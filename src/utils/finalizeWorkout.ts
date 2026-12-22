import type { WorkoutSession, WorkoutSet, RestPeriod } from '../types/workout.types';

export type ConfirmedSet = Pick<WorkoutSet, 'weightKg' | 'reps' | 'rpe' | 'metric'>;
export function remainingRest(rest: RestPeriod, now: number) {
    const elapsed = now - rest.startedAt;
    return elapsed < 0 ? 0 : Math.max(0, rest.durationSec - Math.floor(elapsed / 1000));
}
export function settleRest(session: WorkoutSession, now: number): WorkoutSession {
    const { resting, ...base } = session;
    if (!resting) return session;
    const duration = Math.min(resting.durationSec, Math.max(0, Math.floor((now - resting.startedAt) / 1000)));
    return {
        ...base,
        logs: base.logs.map((log) => ({
            ...log,
            sets: log.sets.map((set) =>
                set.id === resting.setId && set.isCompleted ? { ...set, restDurationSeconds: duration } : set,
            ),
        })),
    };
}

// One store update includes the measurement, completion marker and new rest deadline.
// Replayed confirmation or undo events cannot invert a newer decision.
export function applyConfirmation(
    session: WorkoutSession,
    logId: string,
    setId: string,
    values: ConfirmedSet | null,
    restSec: number,
    now: number,
): WorkoutSession {
    const row = session.logs.find((log) => log.id === logId)?.sets.find((s) => s.id === setId);
    if (!row || row.isCompleted === !!values) return session;
    const base = values || session.resting?.setId === setId ? settleRest(session, now) : session;
    const next = values
        ? {
              ...row,
              ...values,
              isCompleted: true,
              clockStarted: undefined,
              clockPaused: undefined,
              restDurationSeconds: undefined,
          }
        : { ...row, isCompleted: false, restDurationSeconds: undefined };
    const start = values && restSec > 0 && row.setType !== 'WARMUP' && values.metric?.kind !== 'cardio';
    return {
        ...base,
        resting: start ? { setId, startedAt: now, durationSec: restSec } : base.resting,
        logs: base.logs.map((log) =>
            log.id !== logId ? log : { ...log, sets: log.sets.map((set) => (set.id === row.id ? next : set)) },
        ),
    };
}

export function finalizeWorkout(session: WorkoutSession, now = Date.now()): WorkoutSession {
    const base = settleRest(session, now);
    const skipped = [...(base.skipped ?? [])];
    const logs = base.logs
        .flatMap((log) => {
            const sets = log.sets
                .filter((s) => s.isCompleted)
                .map(
                    (
                        { entry, clockStarted, clockPaused, clockElapsedMs, trace, intervalPlan, ...saved },
                        i,
                    ) => ({ ...saved, setNumber: i + 1 }),
                );
            if (!sets.length) {
                if (log.target) skipped.push({ ...log.target });
                return [];
            }
            return [{ ...log, station: log.station?.trim() || undefined, sets }];
        })
        .map((log, order) => ({ ...log, order }));
    let volumeKg = 0,
        totalRpe = 0,
        count = 0;
    for (const log of logs) {
        for (const set of log.sets) {
            if (set.setType !== 'WORKING' && set.setType !== 'DROP') continue;
            volumeKg += set.weightKg * set.reps;
            if (set.rpe != null) {
                count++;
                totalRpe += set.rpe;
            }
        }
    }
    return {
        ...base,
        logs,
        skipped: skipped.length ? skipped : undefined,
        endTime: new Date(Math.max(Date.parse(base.startTime) || 0, now)).toISOString(),
        volumeKg: Number(volumeKg.toFixed(5)),
        averageRPE: count ? Number((totalRpe / count).toFixed(1)) : null,
    };
}
