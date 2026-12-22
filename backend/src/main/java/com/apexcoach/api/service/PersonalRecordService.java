package com.apexcoach.api.service;

import com.apexcoach.api.dto.response.PersonalRecordResponse;
import com.apexcoach.api.entity.Exercise;
import com.apexcoach.api.entity.User;
import com.apexcoach.api.entity.WorkoutSet;
import com.apexcoach.api.entity.enums.SetType;
import com.apexcoach.api.exception.ResourceNotFoundException;
import com.apexcoach.api.repository.ExerciseRepository;
import com.apexcoach.api.repository.WorkoutSetRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.LinkedHashMap;
import com.apexcoach.api.dto.response.PersonalRecordResponse.Attempt;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class PersonalRecordService {

    private final WorkoutSetRepository workoutSetRepository;
    private final ExerciseRepository exerciseRepository;
    private final AuthenticatedUserService authenticatedUserService;

    public PersonalRecordResponse getForExercise(UUID exerciseId) {
        User user = authenticatedUserService.getCurrentUser();
        Exercise exercise = exerciseRepository.findById(exerciseId)
                .filter(e -> e.visibleTo(user))
                .orElseThrow(() -> new ResourceNotFoundException("Exercise", "id", exerciseId));

        List<WorkoutSet> sets = workoutSetRepository
                .findByExerciseLogExerciseIdAndExerciseLogSessionUser(exerciseId, user)
                .stream()
                .filter(s -> s.getSetType() == SetType.WORKING
                        && s.isCompleted() && (s.getReps() > 0 || s.getMetric()!=null))
                .toList();

        return buildResponse(exerciseId,exercise.getName(),sets);
    }

    public List<PersonalRecordResponse> getAllForUser() {
        User user = authenticatedUserService.getCurrentUser();

        List<WorkoutSet> allSets = workoutSetRepository.findAllWithExerciseByUser(user)
                .stream()
                .filter(s -> s.getSetType() == SetType.WORKING
                        && s.isCompleted() && (s.getReps() > 0 || s.getMetric()!=null))
                .toList();

        Map<UUID, List<WorkoutSet>> byExercise = allSets.stream()
                .collect(Collectors.groupingBy(s -> s.getExerciseLog().getExercise().getId()));

        return byExercise.entrySet().stream()
                .map(entry -> {
                    String name = entry.getValue().getFirst().getExerciseLog().getExercise().getName();
                    return buildResponse(entry.getKey(),name,entry.getValue());
                })
                .toList();
    }

    // Epley formula: weight * (1 + reps / 30)
    private BigDecimal epley(BigDecimal weight, int reps) {
        if(reps==1) return weight;
        return weight.multiply(BigDecimal.valueOf(30L+reps)).divide(BigDecimal.valueOf(30),8,RoundingMode.HALF_UP);
    }

    private static java.time.Instant date(WorkoutSet set) {
        return set.getExerciseLog()==null ? null : set.getExerciseLog().getSession().getStartTime();
    }

    private static UUID sessionId(WorkoutSet set) {
        return set.getExerciseLog()==null ? null : set.getExerciseLog().getSession().getId();
    }

    private PersonalRecordResponse buildResponse(UUID id,String name,List<WorkoutSet> sets) {
        Comparator<WorkoutSet> earliest = Comparator.comparing(PersonalRecordService::date,
                        Comparator.nullsFirst(Comparator.reverseOrder()))
                .thenComparing(WorkoutSet::getId,Comparator.nullsFirst(Comparator.reverseOrder()));
        var loaded = sets.stream().filter(s -> s.getReps()>0 && s.getWeightKg().signum()>0).toList();
        WorkoutSet heaviest = loaded.stream().max(Comparator.comparing(WorkoutSet::getWeightKg)
                .thenComparing(earliest)).orElse(null);
        WorkoutSet estimate = loaded.stream().filter(s -> s.getReps()<=10)
                .filter(s -> s.getMetric()==null || ("strength".equals(s.getMetric().kind())
                        && s.getMetric().leftReps()==null && !"alternating".equals(s.getMetric().loadMode())))
                .max(Comparator.comparing((WorkoutSet s)->epley(s.getWeightKg(),s.getReps()))
                        .thenComparing(earliest)).orElse(null);

        Map<String,Attempt> records = new LinkedHashMap<>();
        for (WorkoutSet set : sets.stream().sorted(earliest.reversed()).toList()) {
            var metric = set.getMetric();
            if (metric != null && metric.durationSec()!=null) {
                add(records,set,"activeDuration", BigDecimal.valueOf(metric.durationSec()),"s");
            }
            if (metric != null && metric.distanceM()!=null) {
                if ("carry".equals(metric.kind())) {
                    add(records,set,"carry",set.getWeightKg().multiply(metric.distanceM()),"kg·m");
                } else {
                    add(records,set,"distance",metric.distanceM(),"m");
                }
            }
            if(set.getReps()>0 && set.getWeightKg().signum()>0){
                add(records,set,"externalLoad",set.getWeightKg(),"kg");
            }
            if(set.getReps()>0){
                String key = "reps";
                if (metric!=null && metric.assistanceKg()!=null) {
                    key = "assistedReps@" + metric.assistanceKg().stripTrailingZeros().toPlainString()+"kg";
                }
                add(records,set,key,BigDecimal.valueOf(set.getReps()),"rep");
            }
        }
        return new PersonalRecordResponse(id,name,
                heaviest==null ? null : heaviest.getWeightKg(),heaviest==null ? null : heaviest.getReps(),
                estimate==null ? null : epley(estimate.getWeightKg(),estimate.getReps()).setScale(2,RoundingMode.HALF_UP),
                heaviest==null ? null : date(heaviest),estimate==null ? null : date(estimate),
                heaviest==null ? null : sessionId(heaviest),estimate==null ? null : sessionId(estimate),
                heaviest==null ? null : heaviest.getId(),estimate==null ? null : estimate.getId(),
                List.copyOf(records.values()));
    }

    private void add(Map<String,Attempt> best, WorkoutSet set, String key, BigDecimal score, String unit) {
        String station = set.getExerciseLog()==null ? null : set.getExerciseLog().getStation();
        String group = key + ":" + (station==null?"":station.trim().toLowerCase(java.util.Locale.forLanguageTag("tr")));
        if (score.signum()>0 && (!best.containsKey(group) || best.get(group).score().compareTo(score)<0)) {
            best.put(group,new Attempt(key,score,unit,date(set),sessionId(set),set.getId(), station));
        }
    }
}
