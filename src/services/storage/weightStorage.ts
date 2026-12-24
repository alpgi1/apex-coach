import { msg } from '../../i18n/language';
import { captureConflict, enqueue, mapping, remember, versionString, isOlder } from './outbox';
import * as Crypto from 'expo-crypto';
import { WeightLog } from '../../types/weight.types';
import db from './database';

interface WeightLogRow {
    id: string;
    date: string;
    weightKg: number;
    notes: string | null;
    createdAt: string;
}

export const toDateString = (d = new Date()): string =>
    [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join(
        '-',
    ); // "YYYY-MM-DD"

const rowToLog = (row: WeightLogRow): WeightLog => ({
    id: row.id,
    date: row.date,
    weightKg: row.weightKg,
    notes: row.notes ?? undefined,
    createdAt: row.createdAt,
});

/** Upsert a weight entry for the given date (defaults to today). */
export const logWeight = async (weightKg: number, date?: string, notes?: string): Promise<WeightLog> => {
    if (!Number.isFinite(weightKg) || weightKg < 1 || weightKg > 500) throw Error(msg('Ölçüm geçersiz.'));
    const now = new Date().toISOString();
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone ?? 'UTC';
    const entry: WeightLog = {
        id: Crypto.randomUUID(),
        date: date ?? toDateString(),
        weightKg,
        notes,
        createdAt: now,
    };

    db.withTransactionSync(() => {
        db.runSync(
            `INSERT OR REPLACE INTO body_weight_logs (id,date,weightKg,notes,createdAt,zone)
             VALUES (?,?,?,?,?,?)`,
            [entry.id, entry.date, entry.weightKg, entry.notes ?? null, now, zone],
        );
        enqueue('weight', 'create', entry.date, { ...entry, zone });
    });
    return entry;
};

/** All entries, newest first. */
export const getWeightHistory = async (): Promise<WeightLog[]> => {
    const rows = await db.getAllAsync<WeightLogRow>(`SELECT * FROM body_weight_logs ORDER BY date DESC`);
    return rows.map(rowToLog);
};

/** Last N days of entries, newest first. */
export const getWeightHistoryDays = async (days: number): Promise<WeightLog[]> => {
    const start = new Date();
    start.setDate(start.getDate() - Math.max(days - 1, 0));
    const cutoff = toDateString(start);
    const rows = await db.getAllAsync<WeightLogRow>(
        `SELECT * FROM body_weight_logs WHERE date >= ? ORDER BY date DESC`,
        [cutoff],
    );
    return rows.map(rowToLog);
};

/** Today's entry, or null if not logged yet. */
export const getTodayWeight = async (): Promise<WeightLog | null> => {
    const row = await db.getFirstAsync<WeightLogRow>(`SELECT * FROM body_weight_logs WHERE date = ?`, [
        toDateString(),
    ]);
    return row ? rowToLog(row) : null;
};

export type RemoteWeight = {
    id: string;
    date: string;
    weightKg: number;
    notes?: string | null;
    updatedAt?: string;
    revision?: number;
    zone?: string;
};
export function applyRemoteWeight(l: RemoteWeight) {
    const previous = mapping('weight', l.date)?.modified;
    if (isOlder(previous, l)) return;
    db.runSync(
        `INSERT INTO body_weight_logs(id,date,weightKg,notes,createdAt,zone) VALUES(?,?,?,?,?,?)
         ON CONFLICT(date) DO UPDATE SET weightKg=excluded.weightKg,notes=excluded.notes,createdAt=excluded.createdAt,zone=coalesce(excluded.zone,body_weight_logs.zone)`,
        l.id,
        l.date,
        l.weightKg,
        l.notes ?? null,
        l.updatedAt ?? l.date,
        l.zone ?? null,
    );
    remember('weight', l.date, l.id, versionString(l));
}
export async function upsertWeightLogsFromBackend(logs: RemoteWeight[]) {
    db.withTransactionSync(() => {
        for (const l of logs) {
            if (captureConflict('weight', l.date, l)) continue;
            if (!db.getFirstSync("SELECT 1 FROM pending WHERE kind='weight' AND localId=?", l.date))
                applyRemoteWeight(l);
        }
    });
}
export const deleteWeightLog = async (id: string): Promise<void> => {
    await db.runAsync(`DELETE FROM body_weight_logs WHERE id = ?`, [id]);
};

/**
 * Builds a compact weight context string for the AI system prompt.
 * Returns empty string if no data is available.
 */
export const buildWeightContextString = async (): Promise<string> => {
    const logs = await getWeightHistoryDays(30);
    if (logs.length === 0) return '';

    const latest = logs[0].weightKg;
    const oldest = logs[logs.length - 1].weightKg;
    const delta = latest - oldest;
    const direction = delta > 0.05 ? 'gained' : delta < -0.05 ? 'lost' : 'maintained';
    const absDelta = Math.abs(delta).toFixed(1);
    const minW = Math.min(...logs.map((l) => l.weightKg));
    const maxW = Math.max(...logs.map((l) => l.weightKg));

    return `Body weight (${logs.length} entries from ${logs.at(-1)?.date} to ${logs[0].date}): current ${latest}kg, ${direction} ${absDelta}kg. Range: ${minW}–${maxW}kg.`;
};
