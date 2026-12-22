import { useUserStore } from '../store/userStore';
import { applyConfirmation, type ConfirmedSet, finalizeWorkout } from '../utils/finalizeWorkout';
import * as Crypto from 'expo-crypto';
import { saveWorkoutSession } from '../services/storage/workoutStorage';
import { useWorkoutStore } from '../store/workoutStore';
import { ExerciseLog, WorkoutTemplate, WorkoutSet, TemplateExercise } from '../types/workout.types';

export const useWorkoutSession = () => {
    const store = useWorkoutStore();

    const createLog = (
        exerciseId: string,
        order: number,
        target?: TemplateExercise,
        perHand = false,
    ): ExerciseLog => ({
        id: Crypto.randomUUID(),
        order,
        exerciseId,
        perHand,
        target: target ? { ...target } : undefined,
        sets: Array.from({ length: target?.targetSets ?? 1 }, (_, i) => ({
            id: Crypto.randomUUID(),
            setNumber: i + 1,
            weightKg: target?.targetWeightKg ?? 0,
            reps: 0,
            setType: 'WORKING',
            isCompleted: false,
        })),
    });
    const startWorkout = (name: string, template?: WorkoutTemplate) =>
        store.startSession(
            name,
            template?.exercises.map((target, i) => createLog(target.exerciseId, i, target)),
        );

    const finishWorkout = async (): Promise<void> => {
        const session = useWorkoutStore.getState().activeSession;
        if (!session) return;
        const finalizedSession = finalizeWorkout(session);
        if (!finalizedSession.logs.length) return;
        await saveWorkoutSession(finalizedSession);
        if (useWorkoutStore.getState().activeSession?.id === session.id) {
            store.clearSession();
        }
    };

    const addExercise = (exerciseId: string, target?: TemplateExercise, perHand = false) => {
        const log = createLog(
            exerciseId,
            useWorkoutStore.getState().activeSession?.logs.length ?? 0,
            target,
            perHand,
        );
        store.addExerciseLog(log);
        return log.id;
    };

    const addWarmupSet = (exerciseLogId: string): void => {
        const warmupSet: WorkoutSet = {
            id: Crypto.randomUUID(),
            setNumber: 1,
            weightKg: 0,
            reps: 0,
            rpe: undefined,
            setType: 'WARMUP',
            isCompleted: false,
        };
        store.insertSetAtStart(exerciseLogId, warmupSet);
    };

    const addDropSet = (exerciseLogId: string): void => {
        const fresh = useWorkoutStore.getState().activeSession;
        const existingLog = fresh?.logs.find((l) => l.id === exerciseLogId);
        // Pre-fill with last set's weight so user only needs to lower it
        const lastSet = existingLog?.sets[existingLog.sets.length - 1];
        const dropSet: WorkoutSet = {
            id: Crypto.randomUUID(),
            setNumber: existingLog ? existingLog.sets.length + 1 : 1,
            weightKg: lastSet?.weightKg ?? 0,
            reps: 0,
            rpe: undefined,
            setType: 'DROP',
            isCompleted: false,
        };
        store.addSet(exerciseLogId, dropSet);
    };

    const addEmptySets = (exerciseLogId: string, count: number, weightKg?: number): void => {
        for (let i = 0; i < count; i++) {
            const fresh = useWorkoutStore.getState().activeSession;
            const existingLog = fresh?.logs.find((l) => l.id === exerciseLogId);
            const setNumber = existingLog ? existingLog.sets.length + 1 : i + 1;
            const emptySet: WorkoutSet = {
                id: Crypto.randomUUID(),
                setNumber,
                weightKg: weightKg ?? 0,
                reps: 0,
                rpe: undefined,
                setType: 'WORKING',
                isCompleted: false,
            };
            store.addSet(exerciseLogId, emptySet);
        }
    };

    const confirmSet = (logId: string, setId: string, values: ConfirmedSet | null) => {
        const { activeSession } = useWorkoutStore.getState();
        if (!activeSession) return;
        const user = useUserStore.getState();
        const rest = user.autoStartRestTimer
            ? (activeSession.logs.find((l) => l.id === logId)?.target?.restTargetSeconds ??
              user.restTimerDuration)
            : 0;
        const next = applyConfirmation(activeSession, logId, setId, values, rest, Date.now());
        if (next !== activeSession) useWorkoutStore.setState({ activeSession: next });
    };

    const removeSet = (exerciseLogId: string, setId: string): void => {
        const fresh = useWorkoutStore.getState().activeSession;
        const log = fresh?.logs.find((l) => l.id === exerciseLogId);
        if (!log || log.sets.length <= 1) return;
        store.removeSet(exerciseLogId, setId);
    };

    return {
        // Expose all Zustand state and actions natively
        ...store,

        // Expose custom hook wrappers that integrate SQLite side effects
        startWorkout,
        finishWorkout,
        addExercise,
        addWarmupSet,
        addDropSet,
        addEmptySets,
        confirmSet,
        removeSet,
        reorderLogs: store.reorderLogs,
        setSessionNotes: store.setSessionNotes,
    };
};
