package com.apexcoach.api.dto.response;

import java.math.BigDecimal;
import java.util.UUID;

public record PersonalRecordResponse(
        UUID exerciseId,
        String exerciseName,
        BigDecimal maxWeightKg,
        Integer repsAtMaxWeight,
        BigDecimal estimated1rm,
        java.time.Instant maxWeightDate,
        java.time.Instant estimateDate,
        UUID maxWeightSessionId,
        UUID estimateSessionId,
        UUID maxWeightSetId,
        UUID estimateSetId,
        java.util.List<Attempt> attempts
) {
    public record Attempt(String category, BigDecimal score, String unit, java.time.Instant date,
                          UUID sessionId, UUID setId, String station) {}
}
