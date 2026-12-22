package com.apexcoach.api.dto.response;

import com.apexcoach.api.entity.WorkoutSession;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record WorkoutResponse(
        UUID id,
        UUID clientId,
        String name,
        Instant startTime,
        Instant endTime,
        BigDecimal volumeKg,
        BigDecimal bodyweightKg,
        String notes,
        BigDecimal averageRpe,
        List<ExerciseLogResponse> logs, String skippedTargets
) {
    public static WorkoutResponse from(WorkoutSession session) {
        return new WorkoutResponse(
                session.getId(),
                session.getClientId(),
                session.getName(),
                session.getStartTime(),
                session.getEndTime(),
                session.getVolumeKg(),
                session.getBodyweightKg(),
                session.getNotes(),
                session.getAverageRpe(),
                session.getLogs().stream().map(ExerciseLogResponse::from).toList(), session.getSkippedTargets()
        );
    }
}
