package com.apexcoach.api.service;

import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import com.apexcoach.api.entity.User;

@Service
@RequiredArgsConstructor
public class DeletionLedger {
    private final JdbcTemplate db;
    public record Deleted(String kind, UUID remoteId, UUID clientId) {}

    public void record(User user, String kind, UUID remoteId, UUID clientId) {
        db.update("INSERT INTO sync_deletions(user_id,kind,remote_id,client_id) VALUES (?,?,?,?) ON CONFLICT DO NOTHING",
                user.getId(), kind, remoteId, clientId);
    }

    public void lock(User user) {
        // Serialize competing first writes for this user until commit.
        db.queryForObject("SELECT id FROM users WHERE id=? FOR UPDATE", UUID.class, user.getId());
    }

    public void guard(User user, String kind, UUID clientId) {
        lock(user);
        if (Boolean.TRUE.equals(db.queryForObject(
                "SELECT EXISTS(SELECT 1 FROM sync_deletions WHERE user_id=? AND kind=? AND client_id=?)",
                Boolean.class,user.getId(),kind,clientId))) {
            throw new DeletedObject();
        }
    }

    public List<Deleted> list(User user) {
        return db.query("SELECT kind,remote_id,client_id FROM sync_deletions WHERE user_id=?",
            (rs,i) -> new Deleted(rs.getString(1),rs.getObject(2, UUID.class),rs.getObject(3, UUID.class)),user.getId());
    }
    public static final class DeletedObject extends RuntimeException {}
}
