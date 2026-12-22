package com.apexcoach.api.dto.request;

import com.apexcoach.api.entity.enums.SetType;
import jakarta.validation.constraints.*;

import java.math.BigDecimal;

public record CreateWorkoutSetRequest(

        @Min(value = 1, message = "Set number must be at least 1")
        int setNumber,

        @NotNull(message = "Weight is required")
        @DecimalMin(value = "0.0", message = "Weight must be >= 0")
        @Digits(integer=3, fraction=5)
        BigDecimal weightKg,

        @Min(value = 0, message = "Reps must be >= 0")
        int reps,

        @DecimalMin(value = "1.0", message = "RPE must be between 1 and 10")
        @DecimalMax(value = "10.0", message = "RPE must be between 1 and 10")
        @Digits(integer=2, fraction=1)
        BigDecimal rpe,

        @NotNull(message = "Set type is required")
        SetType setType,

        @Min(value = 0, message = "Rest duration must be >= 0")
        Integer restDurationSeconds,

        boolean isCompleted,
        @jakarta.validation.Valid com.apexcoach.api.entity.SetMetric metric
) {
    @AssertTrue(message = "Completed set has missing or incompatible measurements")
    @com.fasterxml.jackson.annotation.JsonIgnore
    public boolean isValidMeasurement() {
        if (!isCompleted) return true;
        return weightKg != null && weightKg.compareTo(BigDecimal.valueOf(500)) <= 0 && reps <= 200
            && (metric == null ? reps > 0 : metric.matches(reps, weightKg));
    }
}
