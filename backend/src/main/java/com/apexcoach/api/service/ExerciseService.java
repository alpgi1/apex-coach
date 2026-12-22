package com.apexcoach.api.service;

import com.apexcoach.api.dto.request.CreateExerciseRequest;
import com.apexcoach.api.dto.response.ExerciseResponse;
import com.apexcoach.api.entity.Exercise;
import com.apexcoach.api.entity.User;
import com.apexcoach.api.entity.enums.EquipmentType;
import com.apexcoach.api.entity.enums.MuscleGroup;
import com.apexcoach.api.exception.ResourceNotFoundException;
import com.apexcoach.api.repository.ExerciseRepository;
import jakarta.persistence.EntityManager;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Locale;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Transactional
public class ExerciseService {
    private final ExerciseRepository exerciseRepository;
    private final AuthenticatedUserService authenticatedUserService;
    private final EntityManager em;
    private final JdbcTemplate db;

    // Anonymous GETs retain access to defaults only. An API key is never a user JWT.
    private User optionalUser() {
        var authentication = SecurityContextHolder.getContext().getAuthentication();
        return authentication instanceof JwtAuthenticationToken jwt && jwt.isAuthenticated()
                ? authenticatedUserService.getCurrentUser() : null;
    }

    public List<ExerciseResponse> getAll(String name, MuscleGroup muscleGroup, EquipmentType equipment) {
        User viewer = optionalUser();
        List<Exercise> exercises = viewer == null ? exerciseRepository.findByIsCustomFalseOrderByNameAsc()
                : exerciseRepository.findAllVisibleToUser(viewer.getId());
        String q = name == null ? "" : name.strip().toLowerCase(Locale.ROOT);
        return exercises.stream()
                .filter(e -> e.getName().toLowerCase(Locale.ROOT).contains(q))
                .filter(e -> muscleGroup == null || e.getPrimaryMuscleGroup() == muscleGroup)
                .filter(e -> equipment == null || e.getEquipment() == equipment)
                .map(ExerciseResponse::from).toList();
    }

    public ExerciseResponse getById(UUID id) {
        User viewer = optionalUser();
        return exerciseRepository.findById(id).filter(e -> e.visibleTo(viewer))
                .map(ExerciseResponse::from)
                .orElseThrow(() -> new ResourceNotFoundException("Exercise", "id", id));
    }

    public ExerciseResponse createCustom(CreateExerciseRequest req) {
        return putCustom(UUID.randomUUID(), req);
    }

    // The same UUID is used offline and on the server. Archive keeps workout references valid.
    public ExerciseResponse putCustom(UUID id, CreateExerciseRequest req) {
        User owner = authenticatedUserService.getCurrentUser();
        db.queryForObject("SELECT id FROM users WHERE id=? FOR UPDATE", UUID.class, owner.getId());
        var prior = exerciseRepository.findById(id);
        Exercise exercise = prior.orElseGet(() -> Exercise.builder().id(id).isCustom(true).createdBy(owner).build());
        if (!exercise.isCustom() || !exercise.visibleTo(owner))
            throw new ResourceNotFoundException("Exercise", "id", id);
        if (req.operationId() != null && req.operationId().equals(exercise.getLastOperation()))
            return ExerciseResponse.from(exercise);
        com.apexcoach.api.exception.WriteConflict.check(req.baseRevision(), prior.isPresent() ? exercise.getRevision() : -1);
        exercise.setLastOperation(req.operationId() == null ? UUID.randomUUID() : req.operationId());
        exercise.setName(req.name().strip());
        exercise.setPrimaryMuscleGroup(req.primaryMuscleGroup());
        exercise.setPrimaryMuscles(req.primaryMuscles() != null ? req.primaryMuscles() : List.of());
        exercise.setSecondaryMuscles(req.secondaryMuscles() != null ? req.secondaryMuscles() : List.of());
        exercise.setCategory(req.category());
        exercise.setInstructions(req.instructions());
        exercise.setArchived(Boolean.TRUE.equals(req.archived()));
        exercise.setIdealRepsMin(req.idealRepsMin());
        exercise.setIdealRepsMax(req.idealRepsMax());
        if (prior.isEmpty()) {
            exercise.setEquipment(req.equipment());
            exercise.setBilateral(Boolean.TRUE.equals(req.isBilateral()));
            exercise.setMeasurement(req.measurement());
            exercise.setLoadPattern(req.loadPattern());
            // Do not merge here. A concurrent create must never overwrite a different owner's row.
            em.persist(exercise);
        }
        em.flush();
        return ExerciseResponse.from(exercise);
    }

    public void feedback(UUID id, int version, String reason) {
        var user = authenticatedUserService.getCurrentUser();
        exerciseRepository.findById(id).filter(e -> !e.isCustom())
                .orElseThrow(() -> new ResourceNotFoundException("Exercise", "id", id));
        db.update("""
            INSERT INTO exercise_feedback(exercise_id,user_id,content_version,reason) VALUES (?,?,?,?)
            ON CONFLICT(exercise_id,user_id,content_version) DO UPDATE SET reason=excluded.reason
            """, id, user.getId(), version, reason);
    }
}
