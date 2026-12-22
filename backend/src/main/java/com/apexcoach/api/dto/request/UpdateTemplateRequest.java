package com.apexcoach.api.dto.request;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Size;

import java.util.List;

public record UpdateTemplateRequest(

        @Size(max = 100, message = "Name must be at most 100 characters")
        @jakarta.validation.constraints.Pattern(regexp="(?s).*\\S.*") String name,

        @Size(max = 2000, message = "Description must be at most 2000 characters")
        String description,

        List<String> primaryMuscleGroups,

        @Valid
        @Size(min=1, max=150) List<@jakarta.validation.constraints.NotNull TemplateExerciseRequest> exercises,
        Long baseRevision, java.util.UUID operationId
) {}
