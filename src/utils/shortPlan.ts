import type { TemplateExercise } from '../types/workout.types';

export function estimateSeconds(entries: TemplateExercise[]) {
    return entries.reduce((sum, e) => {
        const work = e.targetDurationSec ?? Math.max(30, 4 * (e.targetRepsMax ?? e.targetRepsMin));
        return sum + 60 + e.targetSets * work + Math.max(0, e.targetSets - 1) * (e.restTargetSeconds ?? 90);
    }, 0);
}

// Preserve every locked block, rest prescription and the original ordering. Reduce
// an extra set before considering removal of an entire unlocked exercise.
export function shorten(entries: TemplateExercise[], locked: string[], minutes: number) {
    const compact = entries.map((e) => ({ ...e }));
    const withinBudget = () => estimateSeconds(compact) <= minutes * 60;
    while (!withinBudget()) {
        const eligible = compact.filter((e) => !locked.includes(e.id));
        const item = eligible.reverse().sort((a, b) => b.targetSets - a.targetSets)[0];
        if (!item || (item.targetSets <= 1 && compact.length === 1)) break;
        if (item.targetSets > 1) item.targetSets--;
        else compact.splice(compact.indexOf(item), 1);
    }
    const count = (items: TemplateExercise[]) => items.reduce((sum, e) => sum + e.targetSets, 0);
    return {
        fits: withinBudget() && compact.length > 0,
        items: compact.map((e, order) => ({ ...e, order })),
        before: Math.ceil(estimateSeconds(entries) / 60),
        after: Math.ceil(estimateSeconds(compact) / 60),
        removed: count(entries) - count(compact),
    };
}
