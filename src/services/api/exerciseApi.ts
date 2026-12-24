import { msg } from '../../i18n/language';
import { apiRequest } from './client';
import db from '../storage/database';
import { canonicalId, DEFAULT_EXERCISES, ExerciseSeed, oldIds } from '../storage/defaultExercises';
import {
    enqueue,
    blocked,
    mapping,
    remember,
    versionString,
    captureConflict,
    isOlder,
} from '../storage/outbox';
import type { ExerciseMetadata } from '../../types/exercise.types';
import { guideFor, contentVersion } from '../storage/instructionsMigration';

export const catalogVersion = '15.' + contentVersion;
const shipped = new Map(DEFAULT_EXERCISES.map((e) => [e.id, e]));
type CatalogEntry = ExerciseSeed & Partial<ExerciseMetadata> & { revision?: number };
function countOrphanedReferences() {
    // Inspect before inserting defaults. No guessing by name and no deletion of unknown rows.
    const totals = Object.fromEntries(
        ['exercise_logs', 'template_exercises', 'personal_records'].map((table) => [
            table,
            db.getFirstSync<{ n: number }>(
                `SELECT COUNT(*) n FROM ${table} r LEFT JOIN exercises e ON e.id=r.exerciseId WHERE e.id IS NULL`,
            )?.n ?? 0,
        ]),
    );
    db.runSync(
        'INSERT OR IGNORE INTO app_meta VALUES(?,?)',
        'catalog-orphans-' + catalogVersion,
        JSON.stringify(totals),
    );
}
export function applyCatalog(items: CatalogEntry[], migrate = false, inTransaction = false) {
    const now = new Date().toISOString();
    const apply = () => {
        if (migrate) countOrphanedReferences();
        const statement = db.prepareSync(`INSERT INTO exercises
            (id,name,primaryMuscleGroup,primaryMuscles,secondaryMuscles,equipment,category,idealRepsMin,
            idealRepsMax,isBilateral,instructions,createdAt,updatedAt,isCustom,measurement,loadPattern,archived)
            VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
            ON CONFLICT(id) DO UPDATE SET
            name=excluded.name,primaryMuscleGroup=excluded.primaryMuscleGroup,primaryMuscles=excluded.primaryMuscles,
            secondaryMuscles=excluded.secondaryMuscles,equipment=excluded.equipment,category=excluded.category,
            idealRepsMin=excluded.idealRepsMin,idealRepsMax=excluded.idealRepsMax,isBilateral=excluded.isBilateral,
            instructions=excluded.instructions,gifUrl=NULL,videoUrl=NULL,measurement=excluded.measurement,
            loadPattern=excluded.loadPattern,archived=CASE WHEN ?=1 THEN excluded.archived ELSE exercises.archived END,updatedAt=excluded.updatedAt
            WHERE exercises.isCustom=excluded.isCustom`);
        try {
            for (const e of items) {
                if (!e.id || !e.name || canonicalId(e.id) !== e.id) continue;
                const original = shipped.get(e.id);
                if (e.isCustom) {
                    if (original || captureConflict('exercise', e.id, e) || blocked('exercise', e.id, e.id))
                        continue;
                    if (!inTransaction && isOlder(mapping('exercise', e.id)?.modified, e)) continue;
                }
                // Keep bundled metrics and guides together even if an older server responds.
                if (original && (original.name !== e.name || original.equipment !== e.equipment)) {
                    if (e.archived === true)
                        db.runSync('UPDATE exercises SET archived=1 WHERE id=? AND isCustom=0', e.id);
                    continue;
                }
                statement.executeSync([
                    e.id,
                    e.name,
                    e.primaryMuscleGroup,
                    JSON.stringify(e.primaryMuscles ?? []),
                    JSON.stringify(e.secondaryMuscles ?? []),
                    e.equipment,
                    e.category,
                    e.idealRepsMin,
                    e.idealRepsMax,
                    e.isBilateral ? 1 : 0,
                    e.isCustom ? (e.instructions ?? null) : (guideFor(e)?.text ?? null),
                    e.createdAt ?? now,
                    e.updatedAt ?? now,
                    e.isCustom ? 1 : 0,
                    original?.measurement ??
                        e.measurement ??
                        (e.equipment === 'BODYWEIGHT' ? 'body' : 'strength'),
                    original?.loadPattern ?? e.loadPattern ?? 'standard',
                    e.archived ? 1 : 0,
                    typeof e.archived === 'boolean' ? 1 : 0,
                ]);
                if (e.isCustom) remember('exercise', e.id, e.id, versionString(e));
            }
        } finally {
            statement.finalizeSync();
        }

        // No removal by absence. Relink only the known versioned aliases.
        if (!migrate) return;
        for (const [old, id] of Object.entries(oldIds)) {
            if (!db.getFirstSync('SELECT id FROM exercises WHERE id=? AND isCustom=0', old)) continue;
            for (const table of ['exercise_logs', 'template_exercises'])
                db.runSync(`UPDATE ${table} SET exerciseId=? WHERE exerciseId=?`, id, old);
            db.runSync('UPDATE OR IGNORE personal_records SET exerciseId=? WHERE exerciseId=?', id, old);
            db.runSync(
                'UPDATE exercises SET favorite=1 WHERE id=? AND EXISTS (SELECT 1 FROM exercises WHERE id=? AND favorite=1)',
                id,
                old,
            );
        }
        db.runSync("INSERT OR REPLACE INTO app_meta VALUES('catalog', ?)", catalogVersion);
    };
    if (inTransaction) apply();
    else db.withTransactionSync(apply);
}

export async function syncExercisesFromBackend() {
    const handle = db;
    const { data } = await apiRequest<{ data: (ExerciseSeed & { isCustom?: boolean })[] }>(
        'GET',
        '/api/v1/exercises',
    );
    if (handle === db && Array.isArray(data)) applyCatalog(data);
}

type Feedback = { id: string; reason: 'guide' | 'measurement' | 'media' | 'missing'; version: number };
export function flagContent(id: string, reason: Feedback['reason']) {
    if (!db.getFirstSync('SELECT 1 FROM exercises WHERE id=? AND isCustom=0', id))
        throw Error(msg('Katalog kaydı gerekli.'));
    db.withTransactionSync(() => {
        db.runSync('INSERT OR REPLACE INTO app_meta VALUES(?,?)', flagKey(id), reason);
        enqueue('exercise', 'update', 'feedback-' + id, { id, reason, version: contentVersion });
    });
}
const flagKey = (id: string) => 'feedback-' + contentVersion + '-' + id;
export const isFlagged = (id: string) => !!db.getFirstSync('SELECT 1 FROM app_meta WHERE key=?', flagKey(id));
export async function putCustomExercise(
    body: ExerciseMetadata | Feedback,
    baseRevision?: number,
    operationId?: string,
) {
    const path = '/api/v1/exercises/' + encodeURIComponent(body.id);
    if ('reason' in body) {
        await apiRequest('PUT', path + '/feedback', { version: body.version, reason: body.reason });
        return;
    }
    const {
        name,
        primaryMuscleGroup,
        primaryMuscles,
        secondaryMuscles,
        equipment,
        category,
        idealRepsMin,
        idealRepsMax,
        isBilateral,
        instructions,
        archived,
        measurement,
        loadPattern,
    } = body;
    const result = await apiRequest<{ data: CatalogEntry }>('PUT', path, {
        baseRevision,
        operationId,
        name,
        primaryMuscleGroup,
        primaryMuscles,
        secondaryMuscles,
        equipment,
        category,
        idealRepsMin,
        idealRepsMax,
        isBilateral,
        instructions,
        archived,
        measurement,
        loadPattern,
    });
    if (result?.data?.id !== body.id) throw Error(msg('Hareket kimliği doğrulanamadı.'));
    return result.data;
}
