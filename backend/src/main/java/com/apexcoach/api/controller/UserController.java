package com.apexcoach.api.controller;

import com.apexcoach.api.service.UserDeletionService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/user")
@RequiredArgsConstructor
public class UserController {
    private final UserDeletionService userDeletionService;

    @DeleteMapping("/me")
    public ResponseEntity<?> deleteAccount(@AuthenticationPrincipal Jwt jwt) {
        var state = userDeletionService.requestDeletion(jwt.getSubject());
        if (state == UserDeletionService.State.DELETED) return ResponseEntity.noContent().build();
        return ResponseEntity.accepted().body(new Receipt(state));
    }

    @GetMapping("/me/deletion")
    public Receipt deletionStatus(@AuthenticationPrincipal Jwt jwt) {
        return new Receipt(userDeletionService.state(jwt.getSubject()));
    }

    public record Receipt(UserDeletionService.State state) {}
}
