import { msg } from '../i18n/language';
import type { WorkoutSession, WorkoutSet, TemplateExercise } from '../types/workout.types';
import { measurementSummary, Unit } from './setEntry';

export const ruleVersion = '2.1';
function comparisonKey(set: WorkoutSet, target?: TemplateExercise) {
    const m = set.metric;
    return JSON.stringify([
        m?.kind ?? 'legacy',
        m?.loadMode,
        m?.leftReps != null,
        m?.assistanceKg,
        m?.kind === 'cardio' || m?.kind === 'carry' ? m.distanceM : null,
        m?.rounds ?? 1,
        !!m?.intervalTimeline,
        target?.targetRepsMin,
        target?.targetRepsMax ?? target?.targetRepsMin,
        target?.targetDistanceM,
        target?.targetDurationSec,
        target?.targetRpe,
        target?.targetWeightKg,
        target?.targetSets,
    ]);
}
export function recentAdvice(
    history: WorkoutSession[],
    exerciseId: string,
    targetRpe: number,
    unit: Unit,
    target?: TemplateExercise,
    station?: string,
) {
    const candidates = [...history]
        .sort((a, b) => Date.parse(b.startTime) - Date.parse(a.startTime))
        .flatMap((s) =>
            s.logs
                .filter(
                    (l) =>
                        l.exerciseId === exerciseId &&
                        (station == null ||
                            (l.station ?? '').trim().toLocaleLowerCase('tr-TR') ===
                                station.trim().toLocaleLowerCase('tr-TR')),
                )
                .flatMap((l) =>
                    l.sets
                        .filter(
                            (set) =>
                                set.isCompleted &&
                                set.setType === 'WORKING' &&
                                (set.reps > 0 || set.metric?.durationSec || set.metric?.distanceM),
                        )
                        .map((set) => ({
                            sessionId: s.id,
                            log: l,
                            date: s.startTime,
                            set,
                            station: l.station ?? '',
                            key: comparisonKey(set, l.target),
                        })),
                ),
        );
    const first = candidates.find((c) => !target || comparisonKey(c.set, target) === c.key);
    if (!first) return null;
    const ids = new Set<string>();
    const sources = candidates
        .filter((c) => {
            if (
                c.station.trim().toLocaleLowerCase('tr-TR') !==
                    first.station.trim().toLocaleLowerCase('tr-TR') ||
                c.key !== first.key ||
                ids.has(c.sessionId)
            )
                return false;
            ids.add(c.sessionId);
            return true;
        })
        .slice(0, 3);
    const last = first.set;
    const efforts = sources.map((s) => s.set.rpe).filter((r): r is NonNullable<typeof r> => r != null);
    const evaluate = (threshold: number) => {
        if (
            sources.length >= 2 &&
            target &&
            last.metric?.kind === 'strength' &&
            last.metric.leftReps == null &&
            last.metric.loadMode !== 'alternating'
        ) {
            const logs = sources
                .slice(0, 2)
                .map((s) => s.log.sets.filter((set) => set.isCompleted && set.setType === 'WORKING'));
            const all = logs.flat();
            const same = all.every(
                (set) => comparisonKey(set, target) === first.key && set.weightKg === last.weightKg,
            );
            if (same && logs.every((sets) => sets.length >= target.targetSets)) {
                if (all.some((set) => set.rpe == null))
                    return msg('Son iki seansta eksik RPE var. Yük önerisi için zorlanma bilgisi yetersiz.');
                if (all.some((set) => set.reps < target.targetRepsMin || set.rpe! > threshold))
                    return msg('Son iki seansta bazı setler tekrar veya efor hedefinin dışında kaldı. Tekniğini ve dinlenme aralarını gözden geçir.');
                if (all.every((set) => set.reps >= (target.targetRepsMax ?? target.targetRepsMin)))
                    return (
                        msg('Son iki seansta tüm çalışma setlerin üst tekrar hedefine ulaştı ve RPE') + ' ' +
                        threshold +
                        ' ' + msg('sınırında kaldı. Aynı yükle devam edebilirsin. Kullanılabilir ağırlık aralığın bilinmediği için yük değişmedi.')
                    );
            }
        }
        if (sources.length < 3) return msg('Karşılaştırma için') + ' ' + (3 - sources.length) + ' ' + msg('seans daha gerekiyor.');
        const prefix = msg('Son 3 seans ·') + ' ';
        if (!last.metric)
            return prefix + msg('Eski kayıtlarda yükün nasıl girildiği belirsiz. Yük kıyası yapılmadı.');
        if (last.metric.kind === 'cardio' || last.metric.kind === 'timed') {
            const durations = sources.map((s) => s.set.metric?.durationSec ?? 0);
            if (durations.some((d) => !d)) return prefix + msg('Aktif süre bilgisi eksik.');
            return (
                prefix +
                msg('Aktif süreler, yeniden eskiye') + ' ' +
                durations.join(' / ') +
                ' ' + msg('sn') + '.' +
                (last.metric.kind === 'cardio' && !last.metric.distanceM
                    ? ' ' + msg('Mesafe olmadığı için tempo hesaplanmadı.')
                    : '')
            );
        }
        if (last.metric.kind === 'assisted' && last.metric.assistanceKg == null)
            return prefix + msg('Destek miktarı eksik.');
        if (last.metric.leftReps != null)
            return prefix + msg('Sol ve sağ tekrarlarını ayrı izle. İki tarafı tek yük rekoru olarak kullanma.');
        if (efforts.length < 3)
            return prefix + msg('Zorluk bilgisi eksik. İstersen ilk çalışma setinden sonra RPE ekle.');
        const hard = efforts.filter((r) => r > threshold).length;
        if (hard >= 2)
            return (
                prefix +
                hard +
                ' ' + msg('ilk set RPE') + ' ' +
                threshold +
                ' ' + msg('hedefini aştı. Dinlenme süreni ve tekniğini gözden geçir.')
            );
        return (
            prefix +
            (3 - hard) +
            ' ' + msg('ilk set RPE') + ' ' +
            threshold +
            ' ' + msg('sınırında veya altında. Aynı koşullarla takip edebilirsin.')
        );
    };
    const alternate = targetRpe > 5 ? targetRpe - 1 : targetRpe + 1;
    return {
        exerciseId,
        ruleVersion,
        targetRpe,
        sources: sources.map((s) => ({
            sessionId: s.sessionId,
            workSets: s.log.sets.filter((set) => set.isCompleted && set.setType === 'WORKING').length,
            setId: s.set.id,
            date: s.date,
            summary: measurementSummary(s.set, unit) + (s.set.rpe != null ? ' ' + msg('· RPE') + ' ' + s.set.rpe : ''),
        })),
        rationale:
            (first.station ? first.station + ' · ' : '') +
            msg('İlk çalışma seti ·') + ' ' +
            measurementSummary(last, unit) +
            '\n' +
            evaluate(targetRpe),
        alternate,
        simulation: evaluate(alternate),
    };
}
