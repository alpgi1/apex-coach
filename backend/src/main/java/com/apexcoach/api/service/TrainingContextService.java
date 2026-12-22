package com.apexcoach.api.service;

import com.apexcoach.api.entity.*;
import com.apexcoach.api.entity.enums.SetType;
import com.apexcoach.api.repository.WorkoutSessionRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.util.HexFormat;
import java.util.List;
import java.util.Locale;

/** One deterministic rendering for the preview and the actual provider payload. */
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class TrainingContextService {
    private final WorkoutSessionRepository workoutSessionRepository;
    private static final int LIMIT = 12000;
    private static final DateTimeFormatter DATE = DateTimeFormatter
            .ofPattern("yyyy-MM-dd HH:mm:ss 'UTC'", Locale.ROOT).withZone(ZoneOffset.UTC);

    public TrainingContext buildChatContext(User user) {
        return buildContextSummary(user, 7);
    }

    public TrainingContext buildContextSummary(User user, int dayRange) {
        Instant now = Instant.now();
        var rows = workoutSessionRepository.findTop21ByUserAndStartTimeBetweenOrderByStartTimeDescIdDesc(
                user, now.minus(Duration.ofDays(dayRange)), now);
        return formatSessions(rows,dayRange);
    }

    static TrainingContext formatSessions(List<WorkoutSession> rows, int days) {
        StringBuilder text=new StringBuilder("Son ").append(days)
                .append(" gün · Eşitlenmiş seanslar · Isınma hariç");
        boolean partial=rows.size()>20;
        int count=0;
        for (WorkoutSession session: rows.stream().limit(20).toList()) {
            StringBuilder entry=new StringBuilder("\n\n").append(DATE.format(session.getStartTime()));
            if (session.getEndTime()!=null) {
                var duration=Duration.between(session.getStartTime(),session.getEndTime());
                if (!duration.isNegative()) entry.append(" · Geçen süre ").append(duration.toMinutes()).append(" dk");
            }
            entry.append(" · Yük hacmi ").append(num(session.getVolumeKg())).append(" kg");
            boolean cut=false;
            for (ExerciseLog log:session.getLogs()) {
                Exercise exercise=log.getExercise();
                String label=exercise.isCustom() ? "Özel hareket" : exercise.getName();
                var line=new StringBuilder("\n• ").append(label).append(" (")
                        .append(exercise.getPrimaryMuscleGroup()).append(") · ");
                int completed=0;
                for (WorkoutSet set:log.getSets()) {
                    if (!set.isCompleted() || (set.getSetType()!=SetType.WORKING && set.getSetType()!=SetType.DROP)) continue;
                    if (completed++>0) line.append(", ");
                    appendSet(line,set);
                    if (text.length()+entry.length()+line.length()>LIMIT-160) {cut=true;break;}
                }
                if (cut) break;
                if (completed>0) entry.append(line);
            }
            if (text.length()+entry.length()>LIMIT-100) {partial=true;break;}
            text.append(entry);
            count++;
            if (cut) {partial=true;break;}
        }
        if (count==0) text.append("\nBu dönemde eşitlenmiş seans bulunamadı.");
        if (partial) text.append("\nKısmi özet. Bazı seanslar veya hareketler dışarıda kaldı.");
        return new TrainingContext(text.toString(),count,partial,digest(text.toString()));
    }

    private static void appendSet(StringBuilder out,WorkoutSet set) {
        SetMetric metric=set.getMetric();
        if (metric!=null && metric.durationSec()!=null) {
            out.append(metric.durationSec()).append(" sn");
            if(metric.rounds()!=null)out.append(" · ").append(metric.rounds()).append(" tur");
        } else if (metric!=null && metric.assistanceKg()!=null) {
            out.append(num(metric.assistanceKg())).append(" kg destek");
        } else if (metric!=null && "body".equals(metric.kind())) {
            out.append("Vücut ağırlığı");
            if(set.getWeightKg().signum()>0)out.append(" + ").append(num(set.getWeightKg())).append(" kg");
        } else {
            out.append(num(set.getWeightKg())).append(" kg");
            if(metric!=null && "perHand".equals(metric.loadMode()))out.append("/el");
            if(metric!=null && "alternating".equals(metric.loadMode()))out.append(" dönüşümlü");
        }
        if(metric!=null && metric.leftReps()!=null && metric.rightReps()!=null) {
            out.append(" × sol ").append(metric.leftReps()).append(", sağ ").append(metric.rightReps());
        } else if(set.getReps()>0)out.append(" × ").append(set.getReps());
        if(metric!=null && metric.distanceM()!=null)out.append(" · ").append(num(metric.distanceM())).append(" m");
        if(set.getRpe()!=null)out.append(" · RPE ").append(num(set.getRpe()));
    }

    private static String num(BigDecimal value) {
        return value==null ? "?" : value.stripTrailingZeros().toPlainString();
    }

    private static String digest(String text) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256")
                    .digest(text.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException impossible) {
            throw new IllegalStateException(impossible);
        }
    }

    public record TrainingContext(String text, int workoutsAnalyzed, boolean partial, String digest) {}
}
