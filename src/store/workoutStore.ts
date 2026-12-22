import { useUserStore } from './userStore';
import * as Crypto from 'expo-crypto';
import { create } from 'zustand';
import { ExerciseLog, WorkoutSession, WorkoutSet } from '../types/workout.types';

interface WorkoutStoreState {
    activeSession: WorkoutSession | null;
    isWorkoutActive: boolean;
    historyRevision: number;
    draftError: boolean;
    localReset: number;

    startSession: (name: string, logs?: ExerciseLog[]) => boolean;
    replaceLog: (log: ExerciseLog) => void;
    clearSession: () => void;
    setSessionNotes: (notes: string) => void;
    setStation: (logId: string, station: string) => void;
    addExerciseLog: (log: ExerciseLog) => void;
    addSet: (exerciseLogId: string, set: WorkoutSet) => void;
    insertSetAtStart: (exerciseLogId: string, set: WorkoutSet) => void;
    updateSet: (exerciseLogId: string, set: WorkoutSet) => void;
    removeSet: (exerciseLogId: string, setId: string) => void;
    removeLog: (logId: string) => void;
    reorderLogs: (fromIndex: number, toIndex: number) => void;
}

export const useWorkoutStore = create<WorkoutStoreState>((set, get) => ({
    activeSession: null,
    historyRevision: 0,
    draftError: false,
    localReset: 0,
    isWorkoutActive: false,

    startSession: (name, logs = []) => {
        if (get().isWorkoutActive || !name.trim()) return false;
        const newSession: WorkoutSession = {
            unit: useUserStore.getState().weightUnit,
            id: Crypto.randomUUID(),
            name: name.trim().slice(0, 100),
            startTime: new Date().toISOString(),
            endTime: null,
            volumeKg: 0,
            logs,
            averageRPE: null,
        };

        set({
            activeSession: newSession,
            isWorkoutActive: true,
        });
        return true;
    },

    replaceLog: (log) =>
        set(({ activeSession }) =>
            activeSession
                ? {
                      activeSession: {
                          ...activeSession,
                          logs: activeSession.logs.map((l) => (l.id === log.id ? log : l)),
                      },
                  }
                : {},
        ),
    clearSession: () => set({ activeSession: null, isWorkoutActive: false }),

    setStation: (logId, station) => {
        const log = get().activeSession?.logs.find((row) => row.id === logId);
        if (log) get().replaceLog({ ...log, station: station.slice(0, 40) || undefined });
    },
    setSessionNotes: (notes: string) => {
        set((state) => {
            if (!state.activeSession) return state;
            return { activeSession: { ...state.activeSession, notes } };
        });
    },

    addExerciseLog: (log: ExerciseLog) => {
        set((state) => {
            if (!state.activeSession) return state;

            return {
                activeSession: {
                    ...state.activeSession,
                    logs: [...state.activeSession.logs, log],
                },
            };
        });
    },

    addSet: (exerciseLogId: string, newSet: WorkoutSet) => {
        set((state) => {
            if (!state.activeSession) return state;

            const updatedLogs = state.activeSession.logs.map((log) => {
                if (log.id === exerciseLogId) {
                    return {
                        ...log,
                        sets: [...log.sets, newSet],
                    };
                }
                return log;
            });

            return {
                activeSession: {
                    ...state.activeSession,
                    logs: updatedLogs,
                },
            };
        });
    },

    insertSetAtStart: (exerciseLogId: string, newSet: WorkoutSet) => {
        set((state) => {
            if (!state.activeSession) return state;

            const updatedLogs = state.activeSession.logs.map((log) => {
                if (log.id === exerciseLogId) {
                    const allSets = [newSet, ...log.sets];
                    return {
                        ...log,
                        sets: allSets.map((s, i) => ({ ...s, setNumber: i + 1 })),
                    };
                }
                return log;
            });

            return {
                activeSession: {
                    ...state.activeSession,
                    logs: updatedLogs,
                },
            };
        });
    },

    removeSet: (exerciseLogId: string, setId: string) => {
        set((state) => {
            if (!state.activeSession) return state;

            const updatedLogs = state.activeSession.logs.map((log) => {
                if (log.id !== exerciseLogId) return log;
                const filtered = log.sets
                    .filter((s) => s.id !== setId)
                    .map((s, idx) => ({ ...s, setNumber: idx + 1 }));
                return { ...log, sets: filtered };
            });

            return {
                activeSession: {
                    ...state.activeSession,
                    resting:
                        state.activeSession.resting?.setId === setId ? undefined : state.activeSession.resting,
                    logs: updatedLogs,
                },
            };
        });
    },

    updateSet: (exerciseLogId: string, updatedSet: WorkoutSet) => {
        set((state) => {
            if (!state.activeSession) return state;

            const updatedLogs = state.activeSession.logs.map((log) => {
                if (log.id === exerciseLogId) {
                    return {
                        ...log,
                        sets: log.sets.map((s) => (s.id === updatedSet.id ? updatedSet : s)),
                    };
                }
                return log;
            });

            return {
                activeSession: {
                    ...state.activeSession,
                    logs: updatedLogs,
                },
            };
        });
    },

    removeLog: (logId: string) => {
        set((state) => {
            if (!state.activeSession) return state;
            const { resting, skipped } = state.activeSession;
            const removed = state.activeSession.logs.find((log) => log.id === logId);
            if (!removed) return state;
            return {
                activeSession: {
                    ...state.activeSession,
                    resting: removed.sets.some((s) => s.id === resting?.setId) ? undefined : resting,
                    skipped: removed.target ? [...(skipped ?? []), removed.target] : skipped,
                    logs: state.activeSession.logs
                        .filter((l) => l.id !== logId)
                        .map((log, order) => ({ ...log, order })),
                },
            };
        });
    },

    reorderLogs: (fromIndex: number, toIndex: number) => {
        set((state) => {
            if (!state.activeSession) return state;
            const logs = [...state.activeSession.logs];
            if (!logs[fromIndex] || !logs[toIndex] || fromIndex === toIndex) return state;
            const [moved] = logs.splice(fromIndex, 1);
            logs.splice(toIndex, 0, moved);
            const reordered = logs.map((log, i) => ({ ...log, order: i }));
            return { activeSession: { ...state.activeSession, logs: reordered } };
        });
    },
}));
