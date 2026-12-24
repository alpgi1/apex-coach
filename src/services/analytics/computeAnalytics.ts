import { msg, locale } from '../../i18n/language';
import { ExerciseMetadata, MuscleGroup } from '../../types/exercise.types';
import { Slug } from 'react-native-body-highlighter';
import { WorkoutSession } from '../../types/workout.types';

/* ─────────────── types ─────────────── */

export interface WeeklyVolumePoint {
    label: string;
    value: number;
}

export interface MuscleGroupPoint {
    group: MuscleGroup;
    label: string;
    value: number;
}

/* ─────────────── helpers ─────────────── */

/** Returns the Monday 00:00 of the ISO week containing `date`. */
function getMonday(date: Date): Date {
    const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    const day = d.getDay(); // 0=Sun … 6=Sat
    const diff = day === 0 ? -6 : 1 - day;
    d.setDate(d.getDate() + diff);
    return d;
}

function formatMonday(d: Date): string {
    return d.toLocaleDateString(locale(), { day: 'numeric', month: 'short' });
}

/* ─────────────── Volume Trend ─────────────── */

/**
 * Buckets sessions into ISO weeks (Mon–Sun), sums volumeKg per week,
 * returns the last `weekCount` weeks in chronological order.
 * Weeks with no sessions get value 0.
 */
export function computeWeeklyVolume(
    sessions: Pick<WorkoutSession, 'startTime' | 'volumeKg'>[],
    weekCount = 8,
): WeeklyVolumePoint[] {
    const thisMonday = getMonday(new Date());

    // Generate Monday dates from oldest to newest
    const mondays: Date[] = [];
    for (let i = weekCount - 1; i >= 0; i--) {
        const m = new Date(thisMonday);
        m.setDate(thisMonday.getDate() - i * 7);
        mondays.push(m);
    }

    // Build a map keyed by Monday timestamp → accumulated volume
    const volumeByWeek = new Map<number, number>();
    for (const m of mondays) {
        volumeByWeek.set(m.getTime(), 0);
    }

    for (const s of sessions) {
        const sessionMonday = getMonday(new Date(s.startTime));
        const key = sessionMonday.getTime();
        if (volumeByWeek.has(key)) {
            volumeByWeek.set(key, (volumeByWeek.get(key) ?? 0) + s.volumeKg);
        }
    }

    return mondays.map((m) => ({
        label: formatMonday(m),
        value: Math.round(volumeByWeek.get(m.getTime()) ?? 0),
    }));
}

/* ─────────────── Weekly Muscle Heatmap ─────────────── */

const MUSCLE_SLUGS: Partial<Record<MuscleGroup, Slug[]>> = {
    CHEST: ['chest'],
    BACK: ['upper-back', 'lower-back', 'trapezius'],
    SHOULDERS: ['deltoids'],
    ARMS: ['biceps', 'triceps', 'forearm'],
    LEGS: ['quadriceps', 'hamstring', 'gluteal', 'calves', 'adductors'],
    CORE: ['abs', 'obliques'],
};

export interface MuscleHeatmapPoint {
    slug: Slug;
    intensity: 1 | 2 | 3;
}

// Count completed working and drop sets in the primary group.
// Colours encode set counts, never fatigue or medical recovery.
export function computeWeeklyMuscleHeatmap(
    sessions: WorkoutSession[],
    exerciseMap: Map<string, ExerciseMetadata>,
): MuscleHeatmapPoint[] {
    const start = new Date();
    start.setDate(start.getDate() - 7);
    const sevenDaysAgo = start.getTime();
    const groupVolume: Partial<Record<MuscleGroup, number>> = {};

    for (const session of sessions) {
        if (new Date(session.startTime).getTime() < sevenDaysAgo) continue;
        for (const log of session.logs) {
            const ex = exerciseMap.get(log.exerciseId);
            if (!ex) continue;
            const groups: MuscleGroup[] = [ex.primaryMuscleGroup];
            for (const set of log.sets) {
                if (
                    !set.isCompleted ||
                    (set.setType !== 'WORKING' && set.setType !== 'DROP') ||
                    set.metric?.kind === 'cardio' ||
                    (!set.reps && !set.metric)
                )
                    continue;
                const setVolume = 1;
                for (const group of groups) {
                    groupVolume[group] = (groupVolume[group] ?? 0) + setVolume;
                }
            }
        }
    }

    const result: MuscleHeatmapPoint[] = [];
    for (const [group, volume] of Object.entries(groupVolume) as [MuscleGroup, number][]) {
        if (volume <= 0) continue;
        const [yellowAt, redAt] = [4, 8];
        const intensity: 1 | 2 | 3 = volume >= redAt ? 3 : volume >= yellowAt ? 2 : 1;
        for (const slug of MUSCLE_SLUGS[group] ?? []) {
            result.push({ slug, intensity });
        }
    }
    return result;
}

/* ─────────────── Muscle Group Split ─────────────── */

const GROUP_LABELS: Record<MuscleGroup, string> = {
    get CHEST() { return msg('Göğüs'); },
    get BACK() { return msg('Sırt'); },
    get SHOULDERS() { return msg('Omuz'); },
    get ARMS() { return msg('Kol'); },
    get LEGS() { return msg('Bacak'); },
    get CORE() { return msg('Merkez'); },
    get FULL_BODY() { return msg('Tüm vücut'); },
};
export type ExerciseTotals = { exerciseId: string; sets: number; volume: number };
export function muscleDistribution(
    rows: ExerciseTotals[],
    exerciseMap: Map<string, ExerciseMetadata>,
    mode: 'sets' | 'volume',
) {
    const scores = new Map<MuscleGroup, number>();
    const secondary = new Set<string>();
    for (const row of rows) {
        const ex = exerciseMap.get(row.exerciseId);
        if (!ex || !row[mode]) continue;
        const group = ex.primaryMuscleGroup;
        scores.set(group, (scores.get(group) ?? 0) + row[mode]);
        ex.secondaryMuscles?.forEach((name) => secondary.add(name));
    }
    const points = (Object.keys(GROUP_LABELS) as MuscleGroup[]).map((group) => ({
        group,
        label: GROUP_LABELS[group],
        value: Math.round((scores.get(group) ?? 0) * 100) / 100,
    }));
    return { points, secondary: [...secondary] };
}
export function planProgress(sessions: WorkoutSession[]) {
    let planned = 0,
        done = 0,
        skipped = 0;
    for (const s of sessions) {
        for (const log of s.logs) {
            if (!log.target) continue;
            const count = log.sets.filter((w) => w.isCompleted && w.setType === 'WORKING').length;
            planned += log.target.targetSets;
            done += Math.min(count, log.target.targetSets);
        }
        for (const target of s.skipped ?? []) {
            skipped++;
            planned += target.targetSets;
        }
    }
    return { planned, done, skipped };
}
export function progressLabel(sessions: WorkoutSession[]) {
    const p = planProgress(sessions);
    return p.planned
        ? msg('$0/$1 planlı set tamamlandı', p.done, p.planned) + (p.skipped ? ' ' + msg('· $0 hareket atlandı', p.skipped) : '')
        : '';
}
