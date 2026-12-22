package com.apexcoach.api.service;

import com.apexcoach.api.dto.request.CreateExerciseLogRequest;
import com.apexcoach.api.dto.request.CreateWorkoutRequest;
import com.apexcoach.api.dto.request.CreateWorkoutSetRequest;
import com.apexcoach.api.dto.response.WorkoutResponse;
import com.apexcoach.api.entity.*;
import com.apexcoach.api.entity.enums.SetType;
import com.apexcoach.api.exception.ResourceNotFoundException;
import com.apexcoach.api.repository.ExerciseRepository;
import com.apexcoach.api.repository.WorkoutSessionRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class WorkoutService {

    private final WorkoutSessionRepository workoutSessionRepository;
    private final ExerciseRepository exerciseRepository;
    private final DeletionLedger ledger;
    private final AuthenticatedUserService authenticatedUserService;

    // ── CREATE ───────────────────────────────────────────────

    @Transactional
    public WorkoutResponse create(CreateWorkoutRequest request) {
        User user = authenticatedUserService.getCurrentUser();

        if (request.clientId() != null) {
            ledger.guard(user, "workout", request.clientId());
            var existing = workoutSessionRepository.findByUserAndClientId(user, request.clientId());
            if (existing.isPresent()) return WorkoutResponse.from(existing.get());
        }
        WorkoutSession session = WorkoutSession.builder()
                .clientId(request.clientId())
                .user(user)
                .name(request.name())
                .startTime(request.startTime())
                .endTime(request.endTime())
                .bodyweightKg(request.bodyweightKg())
                .skippedTargets(request.skippedTargets())
                .notes(request.notes())
                .build();

        for (CreateExerciseLogRequest logReq : request.logs()) {
            Exercise exercise = exerciseRepository.findById(logReq.exerciseId()).filter(e -> e.visibleTo(user))
                    .orElseThrow(() -> new ResourceNotFoundException("Exercise", "id", logReq.exerciseId()));

            ExerciseLog log = ExerciseLog.builder()
                    .session(session)
                    .exercise(exercise)
                    .sortOrder(logReq.order())
                    .notes(logReq.notes())
                    .planTarget(logReq.planTarget())
                    .station(logReq.station())
                    .build();

            for (CreateWorkoutSetRequest setReq : logReq.sets()) {
                WorkoutSet set = WorkoutSet.builder()
                        .exerciseLog(log)
                        .setNumber(setReq.setNumber())
                        .metric(setReq.metric())
                        .weightKg(setReq.weightKg())
                        .reps(setReq.reps())
                        .rpe(setReq.rpe())
                        .setType(setReq.setType())
                        .restDurationSeconds(setReq.restDurationSeconds())
                        .isCompleted(setReq.isCompleted())
                        .build();
                log.getSets().add(set);
            }

            session.getLogs().add(log);
        }

        computeVolume(session);
        computeAverageRpe(session);

        WorkoutSession saved = workoutSessionRepository.save(session);
        return WorkoutResponse.from(saved);
    }

    // ── READ (paginated list — user-scoped) ────────────────────

    public Page<WorkoutResponse> getAll(Pageable pageable) {
        User user = authenticatedUserService.getCurrentUser();
        return workoutSessionRepository.findByUserOrderByStartTimeDescIdDesc(user, pageable)
                .map(WorkoutResponse::from);
    }

    // ── READ (single — ownership check) ────────────────────────

    public Page<WorkoutResponse> getOlder(java.time.Instant beforeTime, java.util.UUID beforeId, Pageable pageable) {
        return workoutSessionRepository.findOlder(authenticatedUserService.getCurrentUser(), beforeTime, beforeId, pageable)
                .map(WorkoutResponse::from);
    }

    public WorkoutResponse getById(java.util.UUID id) {
        User user = authenticatedUserService.getCurrentUser();
        WorkoutSession session = workoutSessionRepository.findById(id)
                .filter(s -> s.getUser().getId().equals(user.getId()))
                .orElseThrow(() -> new ResourceNotFoundException("WorkoutSession", "id", id));
        return WorkoutResponse.from(session);
    }

    // ── DELETE (ownership check) ───────────────────────────────

    @Transactional
    public void delete(java.util.UUID id) {
        User user = authenticatedUserService.getCurrentUser();
        WorkoutSession session = workoutSessionRepository.findById(id)
                .filter(s -> s.getUser().getId().equals(user.getId()))
                .orElseThrow(() -> new ResourceNotFoundException("WorkoutSession", "id", id));
        ledger.record(user, "workout", session.getId(), session.getClientId());
        workoutSessionRepository.delete(session);
    }

    // ── PRIVATE HELPERS ─────────────────────────────────────

    private void computeVolume(WorkoutSession session) {
        BigDecimal total = session.getLogs().stream()
                .flatMap(log -> log.getSets().stream())
                .filter(s -> (s.getSetType() == SetType.WORKING || s.getSetType() == SetType.DROP) && s.isCompleted())
                .map(s -> s.getWeightKg().multiply(BigDecimal.valueOf(s.getReps())))
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        session.setVolumeKg(total);
    }

    private void computeAverageRpe(WorkoutSession session) {
        List<BigDecimal> rpeValues = session.getLogs().stream()
                .flatMap(log -> log.getSets().stream())
                .filter(s -> (s.getSetType() == SetType.WORKING || s.getSetType() == SetType.DROP) && s.isCompleted() && s.getRpe() != null)
                .map(WorkoutSet::getRpe)
                .toList();

        if (rpeValues.isEmpty()) {
            session.setAverageRpe(null);
            return;
        }

        BigDecimal sum = rpeValues.stream().reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal avg = sum.divide(BigDecimal.valueOf(rpeValues.size()), 1, RoundingMode.HALF_UP);
        session.setAverageRpe(avg);
    }
}
