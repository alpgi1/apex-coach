package com.apexcoach.api.repository;

import com.apexcoach.api.entity.User;
import com.apexcoach.api.entity.WorkoutSession;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public interface WorkoutSessionRepository extends JpaRepository<WorkoutSession, UUID> {
    java.util.Optional<WorkoutSession> findByUserAndClientId(User user, UUID clientId);

    @org.springframework.data.jpa.repository.Query("""
        select w from WorkoutSession w where w.user = :user
        and (w.startTime < :beforeTime or (w.startTime = :beforeTime and w.id < :beforeId))
        order by w.startTime desc, w.id desc
        """)
    Page<WorkoutSession> findOlder(User user, Instant beforeTime, UUID beforeId, Pageable pageable);

    Page<WorkoutSession> findByUserOrderByStartTimeDescIdDesc(User user, Pageable pageable);

    List<WorkoutSession> findTop21ByUserAndStartTimeBetweenOrderByStartTimeDescIdDesc(
            User user, Instant since, Instant until);
}
