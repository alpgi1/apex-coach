import { msg } from '../../i18n/language';
import db, { owner } from './database';
import {
    legacyPairsQuery,
    parsePreview,
    type LegacyPair,
    type PreviewChoice,
} from '../../utils/dumbbellPreview';

const key = 'dumbbell-preview.v1';
const readRaw = () =>
    db.getFirstSync<{ value: string }>('SELECT value FROM app_meta WHERE key=?', key)?.value ?? null;
export type PairSnapshot = { account: string; rows: LegacyPair[]; raw: string | null; saved: PreviewChoice };

export async function loadPairPreview(): Promise<PairSnapshot> {
    const account = owner;
    const rows = await db.getAllAsync<LegacyPair>(legacyPairsQuery);
    if (!account || account !== owner) throw Error(msg('Hesap değişti.'));
    const raw = readRaw();
    return { account, rows, raw, saved: parsePreview(raw, rows) };
}

export function storePairPreview(snapshot: PairSnapshot, next: PreviewChoice): PairSnapshot {
    const raw = JSON.stringify(next);
    db.withTransactionSync(() => {
        if (!owner || owner !== snapshot.account || snapshot.raw !== readRaw())
            throw Error(msg('Kayıtlar değişti.'));
        const current = db.getAllSync<LegacyPair>(legacyPairsQuery);
        if (
            current.length !== snapshot.rows.length ||
            current.some((row, i) => {
                const prior = snapshot.rows[i];
                return (
                    row.id !== prior.id ||
                    row.startTime !== prior.startTime ||
                    row.reps !== prior.reps ||
                    row.weightKg !== prior.weightKg ||
                    row.exerciseName !== prior.exerciseName ||
                    row.setNumber !== prior.setNumber ||
                    row.sessionId !== prior.sessionId
                );
            })
        )
            throw Error(msg('Kayıtlar değişti.'));
        db.runSync('INSERT OR REPLACE INTO app_meta(key,value) VALUES (?,?)', key, raw);
    });
    return { ...snapshot, raw, saved: next };
}
