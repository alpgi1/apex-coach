package com.apexcoach.api.service;

import com.apexcoach.api.entity.User;
import com.apexcoach.api.repository.UserRepository;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestTemplate;

import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.client.ExpectedCount.once;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withStatus;

@SpringBootTest(properties = {
        "supabase.url=https://identity.invalid", "supabase.service-role-key=mock-only"
})
class AccountLifecycleTest {
    @Autowired private UserDeletionService service;
    @Autowired private ApiKeyService keys;
    @Autowired private UserRepository users;
    @Autowired private RestTemplate http;
    @Autowired private JdbcTemplate sql;
    private MockRestServiceServer provider;
    private final String subject = UUID.randomUUID().toString();
    private final String email = subject + "@fixture.invalid";
    private final String endpoint = "https://identity.invalid/auth/v1/admin/users/" + subject;
    private User user;

    @BeforeEach void init() {
        provider = MockRestServiceServer.bindTo(http).build();
        service.provision(subject, email);
        user = users.findBySupabaseId(subject).orElseThrow();
    }

    @AfterEach void clean() {
        sql.update("DELETE FROM users WHERE supabase_id=?", subject);
        sql.update("DELETE FROM account_deletions WHERE subject_digest=sha256(convert_to(?, 'UTF8'))", subject);
    }

    @Test void pendingRetryBlocksReprovisionAndPurgesAllData() {
        var generated = keys.generateKey(user,"Fixture");
        sql.update("INSERT INTO workout_sessions(user_id,name,start_time) VALUES (?, 'Fixture', now())", user.getId());
        provider.expect(once(), requestTo(endpoint)).andExpect(method(HttpMethod.DELETE))
                .andRespond(withStatus(HttpStatus.SERVICE_UNAVAILABLE));
        provider.expect(once(), requestTo(endpoint)).andExpect(method(HttpMethod.DELETE))
                .andRespond(withStatus(HttpStatus.NO_CONTENT));
        assertThat(service.requestDeletion(subject)).isEqualTo(UserDeletionService.State.PENDING);
        assertThat(keys.validateKey(generated.plaintextKey())).isEmpty();
        assertThat(users.findBySupabaseId(subject)).isPresent();
        assertThatThrownBy(() -> service.provision(subject, email)).isInstanceOf(UserDeletionService.Closing.class);
        assertThatThrownBy(() -> keys.generateKey(user,"late")).isInstanceOf(UserDeletionService.Closing.class);
        sql.update("UPDATE account_deletions SET next_attempt_at=now() WHERE pending_subject=?", subject);
        service.retryDue();
        assertThat(service.requestDeletion(subject)).isEqualTo(UserDeletionService.State.DELETED);
        assertThat(users.findBySupabaseId(subject)).isEmpty();
        assertThat(sql.queryForObject("SELECT count(*) FROM workout_sessions WHERE user_id=?",Integer.class,user.getId())).isZero();
        assertThat(keys.listKeys(user)).isEmpty();
        assertThatThrownBy(() -> service.provision(subject,email)).isInstanceOf(UserDeletionService.Closing.class);
        provider.verify();
    }

    @Test void lostProviderResponseRequiresConfirmedMissingUser() {
        provider.expect(requestTo(endpoint)).andRespond(withStatus(HttpStatus.NOT_FOUND));
        provider.expect(requestTo(endpoint)).andRespond(withStatus(HttpStatus.NOT_FOUND)
                .header("X-SB-Error-Code","user_not_found"));
        assertThat(service.requestDeletion(subject)).isEqualTo(UserDeletionService.State.PENDING);
        sql.update("UPDATE account_deletions SET next_attempt_at=now() WHERE pending_subject=?", subject);
        assertThat(service.requestDeletion(subject)).isEqualTo(UserDeletionService.State.DELETED);
        assertThat(sql.queryForObject("SELECT count(*) FROM account_deletions WHERE pending_subject=?", Integer.class,subject)).isZero();
        provider.verify();
    }

    @Test void revocationRemainsEffectiveAfterLastUse() {
        var key = keys.generateKey(user, "read-only");
        assertThat(keys.validateKey(key.plaintextKey()).map(User::getId)).contains(user.getId());
        keys.revokeKey(key.apiKey().getId(), user);
        assertThat(keys.validateKey(key.plaintextKey())).isEmpty();
    }
}
