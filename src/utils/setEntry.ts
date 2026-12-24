import { countLabel, msg, decimalSeparator } from '../i18n/language.ts';
import type { ExerciseMetadata } from '../types/exercise.types';

// Only simultaneous, two-dumbbell variants. Equipment alone is ambiguous.
const pairedMovements = new Set([
    'Arnold Press',
    'Dumbbell Bench Press',
    'Dumbbell Shoulder Press',
    'Incline Dumbbell Press',
    'Decline Dumbbell Press',
    'Dumbbell Fly',
    'Incline Dumbbell Fly',
    'Dumbbell Shrug',
    'Dumbbell Romanian Deadlift',
    'Dumbbell Lateral Raise',
    'Seated Dumbbell Lateral Raise',
]);

export function canUsePair(exercise?: ExerciseMetadata) {
    if (exercise?.loadPattern)
        return exercise.loadPattern === 'paired' || exercise.loadPattern === 'pairedSides';
    if (exercise?.isCustom) return false;
    return (
        exercise?.equipment === 'DUMBBELL' &&
        ((exercise.isBilateral && pairedMovements.has(exercise.name)) ||
            ["Farmer's Walk", 'Walking Lunge', 'Dumbbell Lunge'].includes(exercise.name))
    );
}

export function convertLoad(text: string, toPerHand: boolean, unit: Unit = 'KG'): string | null {
    if (!text.trim()) return '';
    const amount = parseNumber(text, !toPerHand, unit);
    if (amount == null) return null;
    return String(Number((amount * (toPerHand ? 0.5 : 2)).toFixed(6))).replace('.', decimalSeparator());
}

function parseNumber(text: string, perHand: boolean, unit: Unit = 'KG') {
    const raw = text.trim();
    if (!/^\d+(?:[.,]\d+)?$/.test(raw)) return null;
    const decimals = raw.split(/[.,]/)[1]?.length ?? 0;
    if (decimals > 3 && !(perHand && decimals === 4 && raw.endsWith('5'))) return null;
    const value = Number(raw.replace(',', '.'));
    return Number.isFinite(value) && value <= (unit === 'KG' ? 500 : 1102.311) ? value : null;
}

export function parseSetEntry(weight: string, reps: string, perHand: boolean, bodyweight: boolean) {
    const kg = bodyweight && !weight.trim() ? 0 : parseNumber(weight, perHand);
    const count = Number(reps);
    if (!/^\d+$/.test(reps.trim()) || count < 1 || count > 100 || kg == null) return null;
    const weightKg = kg * (perHand ? 2 : 1);
    if (weightKg > 500) return null;
    return { weightKg, reps: count };
}

import type { ExerciseLog, MeasureKind, SetMetric, WorkoutSet, WorkoutSession } from '../types/workout.types';
export type Unit = 'KG' | 'LBS';
export type Entry = {
    weight: string;
    reps: string;
    rpe: string;
    right?: string;
    minutes?: string;
    seconds?: string;
    distance?: string;
    rounds?: string;
};
export function kindOf(ex?: ExerciseMetadata): MeasureKind {
    if (ex?.measurement) return ex.measurement;
    if (ex?.isCustom) return ex.equipment === 'BODYWEIGHT' ? 'body' : 'strength';
    const name = ex?.name ?? '';
    if (['Treadmill', 'Walking', 'Cycling', 'Running', 'Rowing Machine'].includes(name)) return 'cardio';
    if (['Plank', 'Side Plank', 'Hollow Body Hold', 'Battle Rope Waves'].includes(name)) return 'timed';
    if (["Farmer's Walk", 'Sled Push'].includes(name)) return 'carry';
    if (name === 'Assisted Pull Up') return 'assisted';
    return ex?.equipment === 'BODYWEIGHT' ? 'body' : 'strength';
}
export const sideSpecific = (ex: string | ExerciseMetadata | undefined) => {
    if (typeof ex !== 'string' && ex?.loadPattern)
        return ex.loadPattern === 'sides' || ex.loadPattern === 'pairedSides';
    const name = typeof ex === 'string' ? ex : ex?.isCustom ? '' : (ex?.name ?? '');
    return [
        'Dumbbell Lunge',
        'Walking Lunge',
        'One Arm Dumbbell Row',
        'Barbell Lunge',
        'Bulgarian Split Squat',
        'Single Leg Press',
        'Single Leg Romanian Deadlift',
    ].includes(name);
};
export const alternating = (ex: string | ExerciseMetadata | undefined) => {
    if (typeof ex !== 'string' && ex?.loadPattern) return ex.loadPattern === 'alternating';
    const name = typeof ex === 'string' ? ex : ex?.isCustom ? '' : (ex?.name ?? '');
    return ['Dumbbell Curl', 'Hammer Curl', 'Cross Body Hammer Curl', 'Incline Dumbbell Curl'].includes(name);
};
export function displayLoad(kg: number, unit: Unit = 'KG', digits = 3) {
    return String(Number((kg / (unit === 'KG' ? 1 : 0.45359237)).toFixed(digits))).replace('.', decimalSeparator());
}
export function activeSeconds(elapsedMs: number, pausedMs: number) {
    return Math.max(0, Math.floor((elapsedMs - pausedMs) / 1000));
}
export function pace(seconds: number, metres?: number) {
    return metres && metres > 0 ? Math.round((seconds * 1000) / metres) : null;
}
export function clock(seconds: number) {
    return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
}
const integer = (text: string, max: number) =>
    /^\d+$/.test(text.trim()) && Number(text) <= max ? Number(text) : NaN;
export function parseMeasuredSet(d: Entry, ex: ExerciseMetadata | undefined, perHand: boolean, unit: Unit) {
    if (!ex || (perHand && !canUsePair(ex))) return null;
    if (d.rpe && !/^(?:[1-9]|10|[5-9]\.5)$/.test(d.rpe)) return null;
    const kind = kindOf(ex),
        metric: SetMetric = { kind, unit };
    if (kind === 'cardio' || kind === 'carry') {
        const distance = (d.distance ?? '').trim() || '0';
        if (!/^\d{1,6}([.,]\d{1,3})?$/.test(distance)) return null;
        const metres = Number(distance.replace(',', '.')) * (kind === 'carry' ? 1 : 1000);
        if (metres) metric.distanceM = Number(metres.toFixed(3));
        else if (kind === 'carry') return null;
    }
    if (kind === 'timed' || kind === 'cardio') {
        const seconds =
            integer(d.seconds || '0', kind === 'cardio' ? 59 : 604800) +
            (kind === 'cardio' ? 60 * integer(d.minutes || '0', 10080) : 0);
        if (!seconds || seconds > 604800) return null;
        metric.durationSec = seconds;
        if (d.rounds) {
            const rounds = integer(d.rounds, 999);
            if (!rounds) return null;
            metric.rounds = rounds;
        }
        return { weightKg: 0, reps: 0, metric };
    }
    const raw = kind === 'body' && !d.weight.trim() ? 0 : parseNumber(d.weight, perHand, unit);
    if (raw === null) return null;
    let weightKg = Number((raw * (perHand ? 2 : 1) * (unit === 'KG' ? 1 : 0.45359237)).toFixed(5));
    if (weightKg > 500 || (!weightKg && kind !== 'body')) return null;
    metric.loadMode = perHand
        ? 'perHand'
        : kind === 'body'
          ? 'added'
          : alternating(ex)
            ? 'alternating'
            : ex.equipment === 'DUMBBELL' && !canUsePair(ex)
              ? 'single'
              : 'total';
    if (kind === 'carry') return { weightKg, reps: 0, metric };
    if (kind === 'assisted') {
        metric.loadMode = 'assistance';
        metric.assistanceKg = weightKg;
        weightKg = 0;
    }
    let reps = integer(d.reps, 100);
    if (sideSpecific(ex)) {
        metric.leftReps = reps;
        metric.rightReps = integer(d.right ?? '', 100);
        if (!reps || !metric.rightReps) return null;
        reps += metric.rightReps;
    }
    if (!reps) return null;
    return { weightKg, reps, metric };
}
export function measurementSummary(set: WorkoutSet, unit: Unit = set.metric?.unit ?? 'KG') {
    const m = set.metric;
    const load = (kg: number) => displayLoad(kg, unit) + ' ' + (unit === 'LBS' ? 'lb' : 'kg');
    if (m?.durationSec) {
        const paused = m.intervalTimeline?.split(',').reduce((n, v) => n + Math.max(-Number(v), 0), 0);
        const p = pace(m.durationSec, m.distanceM);
        return [
            clock(m.durationSec),
            m.distanceM ? String(m.distanceM / 1000).replace('.', decimalSeparator()) + ' km' : '',
            p ? clock(p) + ' /km' : '',
            m.rounds ? countLabel(m.rounds, 'tur') : '',
            paused ? clock(Math.floor(paused / 1000)) + ' ' + msg('ara') : '',
        ]
            .filter(Boolean)
            .join(' · ');
    }
    if (m?.kind === 'carry') {
        const distance = m.distanceM ?? 0;
        const label = unit === 'KG' ? 'kg' : 'lb';
        return (
            load(set.weightKg) +
            ' ' + msg('toplam ×') + ' ' +
            String(distance).replace('.', decimalSeparator()) +
            ' m · ' +
            displayLoad(set.weightKg * distance, unit, 2) +
            ' ' +
            label +
            '·m'
        );
    }
    const reps = m?.leftReps != null ? m.leftReps + ' ' + msg('sol /') + ' ' + m.rightReps + ' ' + msg('sağ') : countLabel(set.reps, 'tekrar');
    if (m?.assistanceKg) return load(m.assistanceKg) + ' ' + msg('destek ·') + ' ' + reps;
    if (!set.weightKg) return reps;
    return (
        (m?.loadMode === 'perHand'
            ? (convertLoad(displayLoad(set.weightKg, unit), true, unit) ??
                  displayLoad(set.weightKg / 2, unit)) + (unit === 'KG' ? ' ' + msg('kg/el') : ' ' + msg('lb/el'))
            : (m?.kind === 'body' ? '+' : '') + load(set.weightKg)) +
        ' · ' +
        reps
    );
}
export function activitySummary(workout: WorkoutSession, unit: Unit) {
    const sets = workout.logs.flatMap((log) => log.sets).filter((s) => s.isCompleted);
    const seconds = sets.reduce((n, s) => n + (s.metric?.durationSec ?? 0), 0);
    const m = sets.reduce((n, s) => n + (s.metric?.distanceM ?? 0), 0);
    return (
        [
            workout.volumeKg ? displayLoad(workout.volumeKg, unit, 1) + (unit === 'LBS' ? ' lb' : ' kg') : '',
            seconds ? clock(seconds) : '',
            m >= 1000
                ? String(Number((m / 1000).toFixed(3))).replace('.', decimalSeparator()) + ' km'
                : m
                  ? String(Number(m.toFixed(3))).replace('.', decimalSeparator()) + ' m'
                  : '',
        ]
            .filter(Boolean)
            .join(' · ') || sets.reduce((r, s) => r + s.reps, 0) + ' ' + msg('tekrar')
    );
}

// Keep wall-clock timestamps unchanged even when a past cardio interval was typed in.
export function activityMetrics(session: WorkoutSession | null, elapsed: number, unit: Unit) {
    const all = session?.logs.flatMap((l) => l.sets).filter((s) => s.isCompleted) ?? [];
    const sets = all.filter((s) => s.setType === 'WORKING' || s.setType === 'DROP');
    const seconds = all.reduce((n, s) => n + (s.metric?.durationSec ?? 0), 0);
    const metres = all.reduce((n, s) => n + (s.metric?.distanceM ?? 0), 0);
    const volume = sets.reduce((n, s) => n + s.reps * s.weightKg, 0);
    const reps = sets.reduce((n, s) => n + s.reps, 0);
    const onlyTime = all.length > 0 && all.every((s) => s.metric?.durationSec);
    const duration = onlyTime ? seconds : Math.max(seconds, elapsed);
    const distance =
        metres >= 1000 ? String(Number((metres / 1000).toFixed(3))).replace('.', decimalSeparator()) + ' km' : metres + ' m';
    const [label, value] = volume
        ? [msg('Hacim'), displayLoad(volume, unit, 1) + (unit === 'KG' ? ' kg' : ' lb')]
        : metres
          ? [msg('Mesafe'), distance]
          : onlyTime
            ? [msg('Tur'), String(all.reduce((n, s) => n + (s.metric?.rounds ?? 1), 0))]
            : [msg('Tekrar'), String(reps)];
    return { duration, label, value, onlyTime };
}

export function targetSummary(
    log: import('../types/workout.types').ExerciseLog,
    unit: Unit,
    kind?: MeasureKind,
) {
    const t = log.target;
    if (!t) return '';
    const type = kind ?? log.sets[0]?.metric?.kind;
    const reps =
        type === 'cardio' || type === 'timed' || type === 'carry'
            ? ''
            : ' × ' +
              t.targetRepsMin +
              (t.targetRepsMax && t.targetRepsMax !== t.targetRepsMin ? '–' + t.targetRepsMax : '');
    return [
        t.replacedExerciseName
            ? [
                  t.replacementReason,
                  t.previousEquipment && t.replacementEquipment
                      ? t.previousEquipment + ' → ' + t.replacementEquipment
                      : '',
                  msg('İlk plan ·') + ' ' + t.replacedExerciseName,
              ]
                  .filter(Boolean)
                  .join(' · ')
            : msg('Plan'),
        countLabel(t.targetSets, type === 'cardio' ? 'etap' : 'set') + reps,
        t.targetWeightKg
            ? displayLoad(t.targetWeightKg, unit) +
              (unit === 'KG' ? ' kg' : ' lb') +
              (type === 'assisted' ? ' ' + msg('destek') : type === 'body' ? ' ' + msg('ek yük') : ' ' + msg('toplam'))
            : '',
        t.targetDurationSec ? clock(t.targetDurationSec) : '',
        t.targetDistanceM ? t.targetDistanceM + ' m' : '',
        t.targetRpe ? 'RPE ' + t.targetRpe : '',
        t.restTargetSeconds ? t.restTargetSeconds + ' ' + msg('sn ara') : '',
        t.skipReason &&
        log.sets.filter((row) => row.isCompleted && row.setType === 'WORKING').length < t.targetSets
            ? msg('Eksik set ·') + ' ' + t.skipReason
            : '',
    ]
        .filter(Boolean)
        .join(' · ');
}

// A replacement belongs to one untouched plan entry. Its load and records are
// specific to its equipment. Retain the original prescription as context only.
export function replacePlannedExercise(
    log: ExerciseLog,
    exercise: ExerciseMetadata,
    next: ExerciseMetadata,
    sourceLabel: string,
    destLabel: string,
): ExerciseLog {
    if (
        !log.target ||
        exercise.id !== log.exerciseId ||
        next.id === exercise.id ||
        next.archived ||
        log.sets.some((row) => row.isCompleted || row.entry || row.intervalPlan || row.clockStarted != null)
    )
        return log;
    const original = next.id === log.target.exerciseId;
    const target = {
        ...log.target,
        replacedExerciseName: original ? undefined : (log.target.replacedExerciseName ?? exercise.name),
        replacementReason: original ? undefined : msg('Ekipman dolu'),
        previousEquipment: original ? undefined : (log.target.previousEquipment ?? sourceLabel),
        replacementEquipment: original ? undefined : destLabel,
    };
    return {
        ...log,
        exerciseId: next.id,
        station: undefined,
        target,
        perHand: !original && canUsePair(next),
        sets: log.sets.map((row) => ({
            ...row,
            weightKg: original && row.setType === 'WORKING' ? (target.targetWeightKg ?? 0) : 0,
        })),
    };
}
