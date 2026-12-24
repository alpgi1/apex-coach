import { msg } from '../../i18n/language';
import type { WorkoutSession, WorkoutSet } from '../../types/workout.types';

export interface BestAttempt {
    exerciseId: string;
    sessionId: string;
    station?: string;
    date: string;
    set: WorkoutSet;
    category: string;
    score: number;
}
export function personalBests(history: WorkoutSession[], best = new Map<string, BestAttempt>()) {
    for (const session of history)
        for (const log of session.logs)
            for (const set of log.sets) {
                if (!set.isCompleted || set.setType !== 'WORKING') continue;
                const m = set.metric;
                function consider(category: string, score: number) {
                    if (!score || score <= 0) return;
                    const key =
                        log.exerciseId +
                        ':' +
                        (log.station ?? '').trim().toLocaleLowerCase('tr-TR') +
                        ':' +
                        category +
                        (m?.kind === 'assisted' ? ':' + m.assistanceKg : '');
                    const current = best.get(key);
                    if (
                        !current ||
                        score > current.score ||
                        (score === current.score &&
                            (Date.parse(session.startTime) < Date.parse(current.date) ||
                                (Date.parse(session.startTime) === Date.parse(current.date) &&
                                    set.id < current.set.id)))
                    ) {
                        best.set(key, {
                            category,
                            score,
                            exerciseId: log.exerciseId,
                            sessionId: session.id,
                            station: log.station,
                            set,
                            date: session.startTime,
                        });
                    }
                }
                if (m?.kind === 'cardio') {
                    consider(msg('En uzun aktif süre'), m.durationSec ?? 0);
                    consider(msg('En uzun mesafe'), m.distanceM ?? 0);
                } else if (m?.kind === 'timed') consider(msg('En uzun süre'), m.durationSec ?? 0);
                else if (m?.kind === 'carry') consider(msg('Yük × mesafe'), set.weightKg * (m.distanceM ?? 0));
                else if (m?.kind === 'assisted') consider(msg('Destekli tekrar'), set.reps);
                else if (set.reps > 0) {
                    if (set.weightKg) consider(msg('En yüksek dış yük'), set.weightKg);
                    consider(msg('En çok tekrar'), set.reps);
                    if (
                        set.weightKg &&
                        set.reps <= 10 &&
                        (!m || (m.kind === 'strength' && m.leftReps == null && m.loadMode !== 'alternating'))
                    )
                        consider(msg('Tahmini 1 TM'), set.weightKg * (set.reps === 1 ? 1 : 1 + set.reps / 30));
                }
            }
    return Array.from(best.values()).sort((a, b) => b.date.localeCompare(a.date));
}

export async function scanRecords(
    load: (limit: number, offset: number) => Promise<WorkoutSession[]>,
    active: () => boolean = () => true,
) {
    const best = new Map<string, BestAttempt>();
    const size = 100;
    for (let offset = 0; active(); offset += size) {
        const page = await load(size, offset);
        if (!active()) break;
        const records = personalBests(page, best);
        if (page.length < size) return records;
    }
    return [];
}
