import type { ExerciseMetadata } from '../../types/exercise.types';
import type { WorkoutSession } from '../../types/workout.types';
import { recentAdvice } from '../../utils/progressionLogic';
import type { Unit } from '../../utils/setEntry';

export interface Insight {
    id: string;
    type: 'performance' | 'volume_spike' | 'consistency' | 'intensity';
    severity: 'info' | 'warning' | 'success';
    title: string;
    message: string;
    icon: string;
}

// Compare complete local calendar days. A partial day, a rest day or an unknown load
// does not provide evidence of fatigue, a personal record or a need to change weight.
export function computeInsights(
    sessions: WorkoutSession[],
    exerciseMap: Map<string, ExerciseMetadata>,
    targetRpe: number,
    unit: Unit = 'KG',
    now = new Date(),
): Insight[] {
    const midnight = (days: number) =>
        new Date(now.getFullYear(), now.getMonth(), now.getDate() - days).getTime();
    const eligible = sessions
        .filter(
            (s) =>
                Date.parse(s.startTime) >= midnight(34) &&
                Date.parse(s.startTime) <= now.getTime() &&
                s.logs.some((l) =>
                    l.sets.some(
                        (w) =>
                            w.setType === 'WORKING' &&
                            w.isCompleted &&
                            (w.reps > 0 || w.metric?.durationSec || w.metric?.distanceM),
                    ),
                ),
        )
        .sort((a, b) => Date.parse(b.startTime) - Date.parse(a.startTime));
    if (!eligible.length) return [];
    const results: Insight[] = [];
    for (const log of eligible[0].logs) {
        const metadata = exerciseMap.get(log.exerciseId);
        if (!metadata) continue;
        const advice = recentAdvice(
            eligible,
            log.exerciseId,
            log.target?.targetRpe ?? targetRpe,
            unit,
            log.target,
            log.station ?? '',
        );
        if (!advice) continue;
        results.push({
            id: 'advice-' + advice.sources[0].setId,
            type: 'performance',
            severity: 'info',
            icon: 'barbell',
            title: metadata.name + ' · ' + advice.sources.length + ' seans',
            message: advice.rationale,
        });
        break;
    }
    const period = (end: number) =>
        eligible.filter(
            (s) => Date.parse(s.startTime) >= midnight(end + 7) && Date.parse(s.startTime) < midnight(end),
        );
    const current = period(0),
        prior = period(7);
    const days = (rows: WorkoutSession[]) =>
        new Set(rows.map((s) => new Date(s.startTime).toDateString())).size;
    const volume = (rows: WorkoutSession[]) => rows.reduce((sum, s) => sum + s.volumeKg, 0);
    if (days(current) >= 2 && days(prior) >= 2 && volume(current) > 0 && volume(prior) > 0) {
        const format = (v: number) =>
            Math.round(unit === 'KG' ? v : v / 0.45359237).toLocaleString('tr-TR') +
            (unit === 'KG' ? ' kg' : ' lb');
        results.push({
            id: 'week-' + midnight(0),
            type: 'volume_spike',
            severity: 'info',
            icon: 'bar-chart',
            title: 'Dış yük hacmi',
            message: `Son 7 tam gün · ${current.length} seans, ${format(volume(current))}. Önceki 7 gün · ${prior.length} seans, ${format(volume(prior))}.`,
        });
    }
    results.push({
        id: 'sample-' + eligible[0].id,
        type: 'consistency',
        severity: 'info',
        icon: 'calendar',
        title: 'Son 35 gün',
        message: `${days(eligible)} farklı günde ${eligible.length} seans kaydettin. Yalnızca tamamlanmış çalışma seti olan seanslar sayıldı.`,
    });
    return results;
}
