import { msg } from '../i18n/language.ts';
// Only ambiguous historical sets are eligible. Never reinterpret explicit units,
// one-dumbbell lifts, carries, warmups, incomplete sets or active drafts.
export const legacyPairsQuery = `SELECT w.id,w.setNumber,w.reps,w.weightKg,w.setType,
s.id AS sessionId,s.name AS sessionName,s.startTime,e.name AS exerciseName
FROM workout_sets w
JOIN exercise_logs l ON l.id=w.exerciseLogId
JOIN workout_sessions s ON s.id=l.sessionId
JOIN exercises e ON e.id=l.exerciseId
WHERE w.isCompleted=1 AND s.endTime IS NOT NULL AND w.metric IS NULL
AND w.setType IN ('WORKING','DROP') AND w.reps BETWEEN 1 AND 200
AND w.weightKg>0 AND w.weightKg<=250
AND e.isCustom=0 AND e.equipment='DUMBBELL' AND e.measurement='strength'
AND e.loadPattern IN ('paired','pairedSides')
ORDER BY s.startTime DESC,s.id,l."order",w.setNumber,w.id`;

export type LegacyPair = {
    id: string;
    sessionId: string;
    sessionName: string;
    exerciseName: string;
    startTime: string;
    setNumber: number;
    weightKg: number;
    reps: number;
    setType: 'WORKING' | 'DROP';
};
export interface PreviewChoice {
    selected: string[];
    previous?: string[];
}

export function dayInput(date: Date) {
    return [date.getDate(), date.getMonth() + 1, date.getFullYear()]
        .map((v) => String(v).padStart(2, '0'))
        .join('.');
}
function localDay(value: string) {
    const match = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(value);
    if (!match) return null;
    const [, dd, mm, yyyy] = match;
    const date = new Date(+yyyy, +mm - 1, +dd);
    return dayInput(date) === value ? date : null;
}
export function filterDates(rows: LegacyPair[], from: string, to: string) {
    const first = localDay(from),
        after = localDay(to);
    if (!first || !after || first > after) return null;
    after.setDate(after.getDate() + 1);
    return rows.filter((r) => {
        const t = Date.parse(r.startTime);
        return t >= first.getTime() && t < after.getTime();
    });
}
export function previewTotals(rows: LegacyPair[], selected: ReadonlySet<string>) {
    let before = 0,
        extra = 0,
        count = 0;
    for (const row of rows) {
        const volume = row.weightKg * row.reps;
        before += volume;
        if (selected.has(row.id)) {
            extra += volume;
            count++;
        }
    }
    return { before, after: before + extra, count };
}

// Restrict changes to the rows the user could review. Selections in other
// date ranges survive. Keep one undo snapshot and prune removed IDs.
export function commitPreview(
    rows: LegacyPair[],
    saved: PreviewChoice,
    visible: LegacyPair[],
    draft: ReadonlySet<string>,
): PreviewChoice {
    const shown = new Set(visible.map((row) => row.id));
    const prior = new Set(saved.selected);
    return {
        selected: rows.filter((r) => (shown.has(r.id) ? draft : prior).has(r.id)).map((r) => r.id),
        previous: rows.filter((r) => prior.has(r.id)).map((r) => r.id),
    };
}
export function parsePreview(raw: string | null, rows: LegacyPair[]): PreviewChoice {
    if (!raw) return { selected: [] };
    const data: unknown = JSON.parse(raw);
    if (!data || typeof data !== 'object' || !('selected' in data)) throw Error(msg('Geçersiz seçim'));
    const known = (values: unknown) => {
        if (!Array.isArray(values) || values.some((v) => typeof v !== 'string')) throw Error(msg('Geçersiz seçim'));
        const ids = new Set(values);
        return rows.filter((r) => ids.has(r.id)).map((r) => r.id);
    };
    return { selected: known(data.selected), previous: 'previous' in data ? known(data.previous) : undefined };
}
