package com.apexcoach.api.controller;

import com.apexcoach.api.dto.request.AiChatRequest;
import com.apexcoach.api.dto.request.AiInsightsRequest;
import com.apexcoach.api.dto.response.AiChatResponse;
import com.apexcoach.api.dto.response.AiInsightsResponse;
import com.apexcoach.api.dto.response.ApiResponse;
import com.apexcoach.api.service.AiCoachService;
import jakarta.validation.Valid;
import java.util.UUID;
import com.apexcoach.api.service.TrainingContextService.TrainingContext;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/ai")
@RequiredArgsConstructor
public class AiController {

    private final AiCoachService aiCoachService;

    @GetMapping("/preview")
    public org.springframework.http.ResponseEntity<ApiResponse<TrainingContext>> preview(
            @RequestParam(defaultValue="7") int days) {
        if (days<1 || days>90) return org.springframework.http.ResponseEntity.badRequest().build();
        return org.springframework.http.ResponseEntity.ok()
                .cacheControl(org.springframework.http.CacheControl.noStore())
                .body(ApiResponse.ok(aiCoachService.preview(days)));
    }

    @PostMapping("/chat")
    public ApiResponse<AiChatResponse> chat(@RequestHeader("Idempotency-Key") UUID messageId,
                                             @Valid @RequestBody AiChatRequest request) {
        return ApiResponse.ok(aiCoachService.chat(messageId,request));
    }

    @PostMapping("/insights")
    public ApiResponse<AiInsightsResponse> insights(@Valid @RequestBody AiInsightsRequest request) {
        return ApiResponse.ok(aiCoachService.generateInsights(request));
    }
}
