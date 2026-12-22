package com.apexcoach.api.service;

import com.apexcoach.api.dto.request.CreateTemplateRequest;
import com.apexcoach.api.dto.request.TemplateExerciseRequest;
import com.apexcoach.api.dto.request.UpdateTemplateRequest;
import com.apexcoach.api.dto.response.TemplateResponse;
import com.apexcoach.api.entity.Exercise;
import com.apexcoach.api.entity.TemplateExercise;
import com.apexcoach.api.entity.User;
import com.apexcoach.api.entity.WorkoutTemplate;
import com.apexcoach.api.exception.ResourceNotFoundException;
import com.apexcoach.api.repository.ExerciseRepository;
import com.apexcoach.api.repository.WorkoutTemplateRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class TemplateService {

    private final WorkoutTemplateRepository templateRepository;
    private final ExerciseRepository exerciseRepository;
    private final DeletionLedger ledger;
    private final AuthenticatedUserService authenticatedUserService;

    public List<TemplateResponse> getAll() {
        User user = authenticatedUserService.getCurrentUser();
        return templateRepository.findByUserOrderByCreatedAtDesc(user)
                .stream().map(TemplateResponse::from).toList();
    }

    @Transactional
    public TemplateResponse create(CreateTemplateRequest request) {
        User user = authenticatedUserService.getCurrentUser();

        if (request.clientId() != null) {
            ledger.guard(user, "template", request.clientId());
            var existing = templateRepository.findByUserAndClientId(user, request.clientId());
            if (existing.isPresent()) {
                // A lost 201 can be retried after another device has already edited the plan.
                // The creating device has only observed revision 0.
                com.apexcoach.api.exception.WriteConflict.check(0L, existing.get().getRevision());
                return TemplateResponse.from(existing.get());
            }
        }
        WorkoutTemplate template = WorkoutTemplate.builder()
                .clientId(request.clientId())
                .user(user)
                .name(request.name())
                .description(request.description())
                .primaryMuscleGroups(request.primaryMuscleGroups() != null
                        ? request.primaryMuscleGroups() : List.of())
                .build();

        addExercises(template, request.exercises());
        return TemplateResponse.from(templateRepository.saveAndFlush(template));
    }

    @Transactional
    public TemplateResponse update(UUID id, UpdateTemplateRequest request) {
        User user = authenticatedUserService.getCurrentUser();
        ledger.lock(user);
        WorkoutTemplate template = templateRepository.findById(id)
                .filter(t -> t.getUser().getId().equals(user.getId()))
                .orElseThrow(() -> new ResourceNotFoundException("WorkoutTemplate", "id", id));

        if (request.operationId()!=null && request.operationId().equals(template.getLastOperation()))
            return TemplateResponse.from(template);
        com.apexcoach.api.exception.WriteConflict.check(request.baseRevision(),template.getRevision());
        template.setLastOperation(request.operationId()!=null ? request.operationId() : UUID.randomUUID());
        if (request.name() != null) template.setName(request.name());
        if (request.description() != null || request.operationId()!=null) template.setDescription(request.description());
        if (request.primaryMuscleGroups() != null) template.setPrimaryMuscleGroups(request.primaryMuscleGroups());
        if (request.exercises() != null) {
            template.getExercises().clear();
            addExercises(template, request.exercises());
        }

        return TemplateResponse.from(templateRepository.saveAndFlush(template));
    }

    @Transactional
    public void delete(UUID id, Long baseRevision) {
        User user = authenticatedUserService.getCurrentUser();
        ledger.lock(user);
        WorkoutTemplate template = templateRepository.findById(id)
                .filter(t -> t.getUser().getId().equals(user.getId()))
                .orElseThrow(() -> new ResourceNotFoundException("WorkoutTemplate", "id", id));
        com.apexcoach.api.exception.WriteConflict.check(baseRevision,template.getRevision());
        ledger.record(user, "template", template.getId(), template.getClientId());
        templateRepository.delete(template);
    }

    private void addExercises(WorkoutTemplate template, List<TemplateExerciseRequest> reqs) {
        for (TemplateExerciseRequest r : reqs) {
            Exercise exercise = exerciseRepository.findById(r.exerciseId()).filter(e -> e.visibleTo(template.getUser()))
                    .orElseThrow(() -> new ResourceNotFoundException("Exercise", "id", r.exerciseId()));
            template.getExercises().add(TemplateExercise.builder()
                    .template(template)
                    .exercise(exercise)
                    .sortOrder(r.sortOrder())
                    .targetSets(r.targetSets())
                    .targetRepsMin(r.targetRepsMin())
                    .targetRepsMax(r.targetRepsMax())
                    .targetRpe(r.targetRpe())
                    .restTargetSeconds(r.restTargetSeconds())
                    .targetWeightKg(r.targetWeightKg())
                    .targetDurationSec(r.targetDurationSec())
                    .targetDistanceM(r.targetDistanceM())
                    .build());
        }
    }
}
