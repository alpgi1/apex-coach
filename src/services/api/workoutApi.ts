import { WorkoutSession } from '../../types/workout.types';
import { apiRequest } from './client';

interface CreateWorkoutSetRequest {
    metric?: import('../../types/workout.types').SetMetric;
    setNumber: number;
    weightKg: number;
    reps: number;
    rpe: number | null;
    setType: string;
    restDurationSeconds: number | null;
    isCompleted: boolean;
}

interface CreateExerciseLogRequest {
    station?: string;
    planTarget?: string;
    exerciseId: string;
    order: number;
    notes: string | null;
    sets: CreateWorkoutSetRequest[];
}

interface CreateWorkoutRequest {
    skippedTargets?: string;
    clientId: string;
    name: string;
    startTime: string;
    endTime: string | null;
    bodyweightKg: number | null;
    notes: string | null;
    logs: CreateExerciseLogRequest[];
}

const mapSessionToPayload = (session: WorkoutSession): CreateWorkoutRequest => ({
    clientId: session.id,
    skippedTargets: session.skipped?.length ? JSON.stringify(session.skipped) : undefined,
    name: session.name,
    startTime: session.startTime,
    endTime: session.endTime ?? null,
    bodyweightKg: session.bodyweightKg ?? null,
    notes: session.notes ?? null,
    logs: session.logs.map((log) => ({
        exerciseId: log.exerciseId,
        station: log.station?.trim() || undefined,
        planTarget: log.target ? JSON.stringify(log.target) : undefined,
        order: log.order,
        notes: log.notes ?? null,
        sets: log.sets.map((s) => ({
            metric: s.metric,
            setNumber: s.setNumber,
            weightKg: s.weightKg,
            reps: s.reps,
            rpe: s.rpe ?? null,
            setType: s.setType,
            restDurationSeconds: s.restDurationSeconds ?? null,
            isCompleted: s.isCompleted,
        })),
    })),
});

export const postWorkout = async (session: WorkoutSession): Promise<WorkoutResponse> => {
    const payload = mapSessionToPayload(session);
    const { data } = await apiRequest<{ data: WorkoutResponse }>('POST', '/api/v1/workouts', payload);
    return data;
};

// ── Read-side types & fetch ──────────────────────────

export interface WorkoutResponse extends Omit<WorkoutSession, 'averageRPE' | 'logs'> {
    clientId?: string;
    skippedTargets?: string;
    averageRpe?: number;
    logs: (WorkoutSession['logs'][number] & { planTarget?: string; exerciseName: string })[];
}
interface ApiPageResponse<T> {
    data: { content: T[]; last?: boolean; totalPages?: number };
}

export const fetchWorkouts = (
    page = 0,
    size = 100,
    cursor?: Pick<WorkoutResponse, 'id' | 'startTime'>,
): Promise<ApiPageResponse<WorkoutResponse>> =>
    apiRequest(
        'GET',
        `/api/v1/workouts?page=${page}&size=${size}${cursor ? `&beforeTime=${encodeURIComponent(cursor.startTime)}&beforeId=${encodeURIComponent(cursor.id)}` : ''}`,
    );

export const deleteWorkoutFromBackend = (id: string): Promise<void> =>
    apiRequest('DELETE', `/api/v1/workouts/${id}`);
