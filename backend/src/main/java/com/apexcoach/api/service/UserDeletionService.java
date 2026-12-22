package com.apexcoach.api.service;

import com.apexcoach.api.config.SupabaseConfig;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestTemplate;

import java.util.UUID;

/**
 * Durable delete requests. No transaction remains open during the identity
 * service call. A retry can finish the purge even after the JWT stops working.
 */
@Slf4j
@Service
public class UserDeletionService {
    private final JdbcTemplate sql;
    private final RestTemplate remote;
    private final SupabaseConfig config;
    private final TransactionTemplate write;
    private static final String DIGEST = "sha256(convert_to(?, 'UTF8'))";

    public enum State { ACTIVE, PENDING, DELETED }
    public static final class Closing extends RuntimeException {}

    public UserDeletionService(JdbcTemplate sql, RestTemplate remote, SupabaseConfig config,
                               PlatformTransactionManager manager) {
        this.sql = sql;
        this.remote = remote;
        this.config = config;
        write = new TransactionTemplate(manager);
        write.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
    }

    public State state(String subject) {
        return sql.query("SELECT completed_at FROM account_deletions WHERE subject_digest=" + DIGEST,
            rs -> !rs.next() ? State.ACTIVE : rs.getTimestamp(1) == null ? State.PENDING : State.DELETED,
            subject);
    }

    // Serialize first sign-ins with deletion for the same subject, including
    // accounts that have never created a workout or user profile.
    void lockIdentity(String subject) {
        sql.query("SELECT pg_advisory_xact_lock(hashtextextended(?, 0))", (rs, rowNum) -> Boolean.TRUE, subject);
    }

    void provision(String subject, String email) {
        write.executeWithoutResult(status -> {
            lockIdentity(subject);
            if (state(subject) != State.ACTIVE) throw new Closing();
            String name = email.substring(0, Math.min(email.length(), 50)).split("@", -1)[0];
            sql.update("INSERT INTO users(supabase_id,email,name) VALUES(?,?,?) ON CONFLICT(supabase_id) DO NOTHING",
                       subject, email, name);
        });
    }

    public State requestDeletion(String subject) {
        if (!UUID.fromString(subject).toString().equals(subject))
            throw new IllegalArgumentException("Invalid subject");
        write.executeWithoutResult(status -> {
            lockIdentity(subject);
            sql.update("INSERT INTO account_deletions(subject_digest,pending_subject) VALUES (" + DIGEST
                     + ",?) ON CONFLICT DO NOTHING", subject, subject);
            sql.update("UPDATE api_keys SET is_active=false WHERE user_id IN "
                     + "(SELECT id FROM users WHERE supabase_id=?) AND is_active", subject);
        });
        attempt(subject);
        return state(subject);
    }

    @Scheduled(fixedDelayString = "${app.account-deletion.retry-delay-ms:60000}", initialDelay = 60000)
    public void retryDue() {
        var pending = sql.queryForList("""
                SELECT pending_subject FROM account_deletions
                WHERE completed_at IS NULL AND next_attempt_at <= now()
                ORDER BY next_attempt_at LIMIT 20
                """, String.class);
        for (String subject : pending) attempt(subject);
    }

    private void attempt(String subject) {
        // Take a short lease. A stopped server cannot permanently own a job.
        Integer taken = write.execute(status -> sql.update("""
                UPDATE account_deletions SET attempts=attempts+1,
                    next_attempt_at=now()+interval '1 minute' * least(60, 1 << least(6, attempts))
                WHERE pending_subject=? AND next_attempt_at <= now()
                """, subject));
        if (!Integer.valueOf(1).equals(taken)) return;
        try {
            removeIdentity(subject);
            write.executeWithoutResult(status -> {
                lockIdentity(subject);
                // Custom exercises have ON DELETE SET NULL in older schemas.
                // Delete the owning logs and plans first so private text never becomes public.
                var ids = sql.queryForList("SELECT id FROM users WHERE supabase_id=? FOR UPDATE", UUID.class, subject);
                for (UUID id : ids) {
                    sql.update("DELETE FROM workout_sessions WHERE user_id=?", id);
                    sql.update("DELETE FROM workout_templates WHERE user_id=?", id);
                    sql.update("DELETE FROM personal_records WHERE user_id=?", id);
                    sql.update("DELETE FROM exercises WHERE created_by=? AND is_custom", id);
                    sql.update("DELETE FROM users WHERE id=?", id);
                }
                sql.update("UPDATE account_deletions SET completed_at=now(), pending_subject=NULL WHERE pending_subject=?",
                           subject);
            });
        } catch (RuntimeException failure) {
            // Do not log response bodies, request headers, or subject identifiers.
            log.warn("Account deletion awaits retry ({})", failure.getClass().getSimpleName());
        }
    }

    private void removeIdentity(String subject) {
        if (config.getServiceRoleKey() == null || config.getServiceRoleKey().isBlank())
            throw new IllegalStateException("Identity service unavailable");
        String endpoint = config.getUrl() + "/auth/v1/admin/users/{subject}";
        HttpHeaders headers = new HttpHeaders();
        headers.set("apikey", config.getServiceRoleKey());
        headers.setBearerAuth(config.getServiceRoleKey());
        try {
            var response = remote.exchange(endpoint, HttpMethod.DELETE, new HttpEntity<>(headers), Void.class, subject);
            if (!response.getStatusCode().is2xxSuccessful())
                throw new IllegalStateException("Deletion not confirmed");
        } catch (HttpClientErrorException.NotFound e) {
            // A missing route or proxy 404 must not be interpreted as a successful deletion.
            if (e.getResponseHeaders() == null ||
                    !"user_not_found".equals(e.getResponseHeaders().getFirst("X-SB-Error-Code"))) throw e;
        }
    }
}
