package com.apexcoach.api.service;

import com.apexcoach.api.dto.request.AiChatRequest;
import com.apexcoach.api.dto.response.AiChatResponse;
import com.apexcoach.api.exception.WriteConflict;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.List;
import java.util.UUID;
import java.util.function.Supplier;

/** Autocommit short leases. Never hold a DB connection during an external request. */
@Service
@RequiredArgsConstructor
public class CoachTurnStore {
    private final JdbcTemplate sql;

    public AiChatResponse once(UUID account, UUID message, AiChatRequest request, Supplier<AiChatResponse> provider) {
        UUID lease = UUID.randomUUID();
        byte[] fingerprint = fingerprint(request);
        int claimed = sql.update("""
            INSERT INTO coach_turns(user_id,message_id,fingerprint,lease)
            VALUES(?,?,?,?)
            ON CONFLICT (user_id,message_id) DO UPDATE
                SET lease=EXCLUDED.lease, lease_until=EXCLUDED.lease_until
                WHERE coach_turns.fingerprint=EXCLUDED.fingerprint
                AND coach_turns.lease_until<=now() AND coach_turns.answer IS NULL
            """,account,message,fingerprint,lease);
        if (claimed == 0) {
            return sql.query("""
                SELECT answer,tokens FROM coach_turns
                WHERE user_id=? AND message_id=? AND fingerprint=? AND answer IS NOT NULL AND expires_at>now()
                """,(rs,i)->new AiChatResponse(rs.getString(1),rs.getInt(2)),account,message,fingerprint)
                .stream().findFirst().orElseThrow(WriteConflict::new);
        }
        AiChatResponse response;
        try {
            response = provider.get();
        } catch (RuntimeException error) {
            sql.update("DELETE FROM coach_turns WHERE user_id=? AND message_id=? AND lease=? AND answer IS NULL",
                    account,message,lease);
            throw error;
        }
        int saved = sql.update("""
            UPDATE coach_turns SET answer=?,tokens=? WHERE user_id=? AND message_id=? AND lease=?
            """, response.message(),response.tokensUsed(),account,message,lease);
        if (saved != 1) throw new WriteConflict();
        return response;
    }

    @Scheduled(fixedDelay=60000, initialDelay=10000)
    public void purgeExpired() {
        sql.update("DELETE FROM coach_turns WHERE expires_at<=now()");
    }

    private static byte[] fingerprint(AiChatRequest request) {
        try {
            var hash = MessageDigest.getInstance("SHA-256");
            feed(hash,request.message());
            feed(hash,Boolean.TRUE.equals(request.shareTraining()) ? request.trainingDigest() : "");
            List<AiChatRequest.ChatMessage> history=request.conversationHistory();
            if (history!=null) for(var entry:history) {
                feed(hash,entry.role());
                feed(hash,entry.text());
            }
            return hash.digest();
        } catch (NoSuchAlgorithmException impossible) {
            throw new IllegalStateException(impossible);
        }
    }

    private static void feed(MessageDigest hash, String value) {
        byte[] bytes = value.getBytes(StandardCharsets.UTF_8);
        hash.update(ByteBuffer.allocate(4).putInt(bytes.length).array());
        hash.update(bytes);
    }
}
