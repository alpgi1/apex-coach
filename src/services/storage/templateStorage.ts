import { msg } from '../../i18n/language';
import * as Crypto from 'expo-crypto';
import { MuscleGroup } from '../../types/exercise.types';
import { RPEScale, TemplateExercise, WorkoutTemplate } from '../../types/workout.types';
import db from './database';
import { captureConflict, isOlder, versionString, blocked, enqueue, erase, remember, mapping } from './outbox';
import { canonicalId } from './defaultExercises';

interface WorkoutTemplateRow {
    id: string;
    name: string;
    description: string | null;
    primaryMuscleGroups: string; // JSON array
    createdAt: string;
    updatedAt: string;
}

interface TemplateExerciseRow {
    id: string;
    templateId: string;
    exerciseId: string;
    order: number;
    targetSets: number;
    targetRepsMin: number;
    targetRepsMax: number | null;
    targetRpe: number | null;
    restTargetSeconds: number | null;
    targetWeightKg: number | null;
    targetDurationSec: number | null;
    targetDistanceM: number | null;
}

const mapRowToTemplateExercise = (row: TemplateExerciseRow): TemplateExercise => ({
    id: row.id,
    exerciseId: row.exerciseId,
    order: row.order,
    targetSets: row.targetSets,
    targetRepsMin: row.targetRepsMin,
    targetRepsMax: row.targetRepsMax ?? undefined,
    targetRpe: row.targetRpe != null ? (row.targetRpe as RPEScale) : undefined,
    restTargetSeconds: row.restTargetSeconds ?? undefined,
    targetWeightKg: row.targetWeightKg ?? undefined,
    targetDurationSec: row.targetDurationSec ?? undefined,
    targetDistanceM: row.targetDistanceM ?? undefined,
});

const mapRowToTemplate = (row: WorkoutTemplateRow, exercises: TemplateExercise[]): WorkoutTemplate => ({
    id: row.id,
    name: row.name,
    description: row.description ?? undefined,
    exercises,
    primaryMuscleGroups: JSON.parse(row.primaryMuscleGroups) as MuscleGroup[],
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
});

const attachTemplateExercises = (templateId: string): TemplateExercise[] => {
    const rows = db.getAllSync<TemplateExerciseRow>(
        `SELECT * FROM template_exercises WHERE templateId = ? ORDER BY "order" ASC`,
        [templateId],
    );
    return rows.map(mapRowToTemplateExercise);
};

export function insertTemplate(template: WorkoutTemplate) {
    if (
        !template.exercises.length ||
        !template.exercises.every(
            (e) =>
                e.targetRepsMin >= 1 &&
                (e.targetRepsMax ?? e.targetRepsMin) >= e.targetRepsMin &&
                e.targetSets >= 1,
        )
    )
        throw new Error(msg('Plan hedeflerini kontrol et.'));
    db.runSync(
        `INSERT INTO workout_templates (id, name, description, primaryMuscleGroups, createdAt, updatedAt)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
            template.id,
            template.name,
            template.description ?? null,
            JSON.stringify(template.primaryMuscleGroups),
            template.createdAt,
            template.updatedAt,
        ],
    );

    for (const ex of template.exercises) {
        db.runSync(
            `INSERT INTO template_exercises
                (id, templateId, exerciseId, "order", targetSets, targetRepsMin, targetRepsMax, targetRpe, restTargetSeconds, targetWeightKg,targetDurationSec,targetDistanceM)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                ex.id,
                template.id,
                canonicalId(ex.exerciseId),
                ex.order,
                ex.targetSets,
                ex.targetRepsMin,
                ex.targetRepsMax ?? ex.targetRepsMin,
                ex.targetRpe ?? null,
                ex.restTargetSeconds ?? null,
                ex.targetWeightKg ?? null,
                ex.targetDurationSec ?? null,
                ex.targetDistanceM ?? null,
            ],
        );
    }
}

export async function getAllTemplates() {
    const groups = new Map<string, TemplateExercise[]>();
    for (const row of db.getAllSync<TemplateExerciseRow>(
        'SELECT * FROM template_exercises ORDER BY templateId,"order",id',
    )) {
        const list = groups.get(row.templateId) ?? [];
        list.push(mapRowToTemplateExercise(row));
        groups.set(row.templateId, list);
    }
    return db
        .getAllSync<WorkoutTemplateRow>('SELECT * FROM workout_templates ORDER BY name,id')
        .map((row) => mapRowToTemplate(row, groups.get(row.id) ?? []));
}
export async function getTemplateById(id: string) {
    const row = db.getFirstSync<WorkoutTemplateRow>('SELECT * FROM workout_templates WHERE id=?', id);
    return row
        ? { ...mapRowToTemplate(row, attachTemplateExercises(id)), initialUpdatedAt: row.updatedAt }
        : null;
}
export async function saveTemplate(t: WorkoutTemplate) {
    db.withTransactionSync(() => {
        insertTemplate(t);
        enqueue('template', 'create', t.id, t);
    });
}
export async function updateTemplate(t: WorkoutTemplate & { initialUpdatedAt?: string }) {
    db.withTransactionSync(() => {
        assertCurrent(t.id, t.initialUpdatedAt);
        db.runSync('DELETE FROM workout_templates WHERE id=?', t.id);
        insertTemplate(t);
        enqueue('template', 'update', t.id, t);
    });
}
function assertCurrent(id: string, initial?: string) {
    const current = db.getFirstSync<{ updatedAt: string }>(
        'SELECT updatedAt FROM workout_templates WHERE id=?',
        id,
    );
    if (initial && current?.updatedAt !== initial) throw Error(msg('Plan değişti · Son sürümü açarak tekrar dene.'));
}
export async function deleteTemplate(id: string, initial?: string) {
    db.withTransactionSync(() => {
        assertCurrent(id, initial);
        erase('template', id);
    });
}

export type RemoteTemplate = Omit<WorkoutTemplate, 'exercises'> & {
    clientId?: string;
    revision?: number;
    exercises: (TemplateExercise & { sortOrder: number })[];
};
export function applyRemoteTemplate(t: RemoteTemplate) {
    const id = t.clientId || t.id;
    const version = mapping('template', id)?.modified;
    if (isOlder(version, t)) return;
    db.runSync('DELETE FROM workout_templates WHERE id=?', id);
    insertTemplate({
        ...t,
        id,
        primaryMuscleGroups: t.primaryMuscleGroups ?? [],
        exercises: t.exercises.map((e) => ({ ...e, order: e.sortOrder })),
    });
    remember('template', id, t.id, versionString(t));
}
export async function upsertTemplatesFromBackend(rows: RemoteTemplate[]) {
    db.withTransactionSync(() => {
        for (const t of rows) {
            const id = t.clientId || t.id;
            if (captureConflict('template', id, t) || blocked('template', id, t.id)) continue;
            applyRemoteTemplate(t);
        }
    });
}
