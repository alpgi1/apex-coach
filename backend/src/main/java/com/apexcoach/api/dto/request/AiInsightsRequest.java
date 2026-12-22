package com.apexcoach.api.dto.request;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;

public record AiInsightsRequest(

        @Min(value = 1, message = "Day range must be at least 1")
        @Max(value = 90, message = "Day range must be at most 90")
        int dayRange,
        @jakarta.validation.constraints.AssertTrue boolean shareTraining,
        @jakarta.validation.constraints.NotBlank
        @jakarta.validation.constraints.Pattern(regexp="[0-9a-f]{64}") String trainingDigest
) {}
