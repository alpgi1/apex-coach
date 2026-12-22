package com.apexcoach.api.service;

import com.apexcoach.api.entity.User;
import com.apexcoach.api.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class AuthenticatedUserService {
    private final UserRepository userRepository;
    private final UserDeletionService lifecycle;

    @Transactional(readOnly = true)
    public User getCurrentUser() {
        var auth = (JwtAuthenticationToken) SecurityContextHolder.getContext().getAuthentication();
        String subject = auth.getToken().getSubject();
        if (lifecycle.state(subject) != UserDeletionService.State.ACTIVE) throw new UserDeletionService.Closing();
        return userRepository.findBySupabaseId(subject).orElseGet(() -> {
            // A first visit often occurs inside a read-only GET transaction.
            lifecycle.provision(subject, auth.getToken().getClaimAsString("email"));
            return userRepository.findBySupabaseId(subject).orElseThrow(UserDeletionService.Closing::new);
        });
    }
}
