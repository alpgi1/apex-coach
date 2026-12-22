package com.apexcoach.api.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.util.List;

public record AiChatRequest(

        @NotBlank(message = "Message is required")
        @Size(max = 2000, message = "Message must be at most 2000 characters")
        String message,

        @Size(max = 12, message = "Conversation history too long")
        List<@jakarta.validation.Valid @jakarta.validation.constraints.NotNull ChatMessage> conversationHistory,

        Boolean shareTraining,
        @jakarta.validation.constraints.Pattern(regexp="[0-9a-f]{64}") String trainingDigest
) {
    public record ChatMessage(
            @NotBlank(message = "Role is required")
            @jakarta.validation.constraints.Pattern(regexp="user|model") String role,
            @NotBlank(message = "Text is required")
            @Size(max=2000) String text
    ) {}
}
