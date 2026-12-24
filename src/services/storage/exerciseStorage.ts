import { msg } from '../../i18n/language';
import {
    EquipmentType,
    ExerciseCategory,
    ExerciseMetadata,
    MuscleGroup,
    PersonalRecord,
    SpecificMuscle,
} from '../../types/exercise.types';
import db from './database';
import { enqueue } from './outbox';
import { guideFor } from './instructionsMigration';
import { applyCatalog, catalogVersion } from '../api/exerciseApi';
import { canonicalId, DEFAULT_EXERCISES } from './defaultExercises';

interface ExerciseRow {
    measurement?: ExerciseMetadata['measurement'];
    loadPattern?: ExerciseMetadata['loadPattern'];
    archived: number;
    favorite: number;
    lastUsed?: string;
    id: string;
    name: string;
    primaryMuscleGroup: MuscleGroup;
    primaryMuscles: string; // JSON parsed
    secondaryMuscles: string | null; // JSON parsed
    equipment: EquipmentType;
    category: ExerciseCategory;
    idealRepsMin: number;
    idealRepsMax: number;
    isBilateral: number; // 0 or 1
    instructions: string | null;
    videoUrl: string | null;
    gifUrl: string | null;
    createdAt: string;
    updatedAt: string;
    isCustom: number; // 0 or 1
}

interface PersonalRecordRow {
    exerciseId: string;
    estimatedOneRepMax: number;
    maxWeightKg: number;
    repsAtMaxWeight: number;
    maxReps: number;
    weightAtMaxRepsKg: number;
    maxSessionVolumeKg: number;
    dateAchieved: string;
}

const mapRowToExercise = (row: ExerciseRow): ExerciseMetadata => ({
    id: row.id,
    favorite: row.favorite === 1,
    archived: row.archived === 1,
    measurement: row.measurement ?? (row.equipment === 'BODYWEIGHT' ? 'body' : 'strength'),
    loadPattern: row.loadPattern ?? 'standard',
    lastUsed: row.lastUsed,
    name: row.name,
    primaryMuscleGroup: row.primaryMuscleGroup,
    primaryMuscles: JSON.parse(row.primaryMuscles) as SpecificMuscle[],
    secondaryMuscles: row.secondaryMuscles ? (JSON.parse(row.secondaryMuscles) as SpecificMuscle[]) : undefined,
    equipment: row.equipment,
    category: row.category,
    idealRepsMin: row.idealRepsMin,
    idealRepsMax: row.idealRepsMax,
    isBilateral: row.isBilateral === 1,
    instructions: row.isCustom ? row.instructions || undefined : guideFor({ id: row.id, name: row.name })?.text,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    isCustom: row.isCustom === 1,
});

export const seedExercises = async () => {
    if (
        db.getFirstSync<{ value: string }>("SELECT value FROM app_meta WHERE key='catalog'")?.value !==
        catalogVersion
    )
        applyCatalog(DEFAULT_EXERCISES, true);
};

export const getAllExercises = async (): Promise<ExerciseMetadata[]> => {
    const rows = await db.getAllAsync<ExerciseRow>(`SELECT e.*,h.lastUsed FROM exercises e LEFT JOIN (
        SELECT l.exerciseId,MAX(s.startTime) lastUsed FROM exercise_logs l
        JOIN workout_sessions s ON s.id=l.sessionId GROUP BY l.exerciseId
    ) h ON e.id=h.exerciseId ORDER BY e.favorite DESC,h.lastUsed DESC,e.name`);
    return rows.filter((e) => canonicalId(e.id) === e.id).map(mapRowToExercise);
};

export async function toggleFavorite(id: string) {
    await db.runAsync('UPDATE exercises SET favorite=1-favorite WHERE id=?', id);
}

export const getExerciseById = async (id: string): Promise<ExerciseMetadata | null> => {
    const row = await db.getFirstAsync<ExerciseRow>('SELECT * FROM exercises WHERE id = ?', [canonicalId(id)]);
    return row ? mapRowToExercise(row) : null;
};

const aliases: Record<string, string> = {
    'Push Up': 'şınav sinav',
    'Pull Up': 'barfiks',
    'Assisted Pull Up': 'destekli barfiks',
    Bodyweight: 'vücut ağırlığı',
    'Barbell Bench Press': 'bench press göğüs itiş bar',
    'Dumbbell Bench Press': 'dambıl göğüs press',
    'One Arm Dumbbell Row': 'tek kol dambıl row',
    'Dumbbell Shoulder Press': 'omuz press dambıl',
    'Goblet Squat': 'çömelme',
    Running: 'koşu koşma kardiyo',
    Treadmill: 'koşu bandı kardiyo',
    Walking: 'yürüyüş kardiyo',
    Cycling: 'bisiklet kardiyo',
    'Rowing Machine': 'kürek kardiyo',
    "Farmer's Walk": 'ağırlık taşıma',
    'Side Plank': 'yan plank',
    'Barbell Squat': 'squat çömelme',
    Deadlift: 'yerden kaldırma',
};
const fold = (s: string) =>
    s
        .toLowerCase()
        .replace(/ı/g, 'i')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]/g, '');
export const searchExercises = async (filters: {
    name?: string;
    archived?: boolean;
    muscleGroup?: MuscleGroup;
    equipment?: EquipmentType;
}) => {
    const query = fold(filters.name ?? '');
    const tokens = (filters.name ?? '').split(/\s+/).map(fold).filter(Boolean);
    const match = (ex: ExerciseMetadata) => {
        const terms = [ex.name];
        if (!ex.isCustom)
            terms.push(
                guideFor(ex)?.title ?? '',
                Object.prototype.hasOwnProperty.call(aliases, ex.name) ? aliases[ex.name] : '',
            );
        const words = terms.map(fold);
        if (!query) return 0;
        if (words.includes(query)) return 0;
        if (words.some((term) => term.includes(query))) return 1;
        if (words.some((term) => tokens.every((token) => term.includes(token)))) return 2;
        return tokens.every((token) => words.some((term) => term.includes(token))) ? 3 : 4;
    };
    return (await getAllExercises())
        .filter(
            (ex) =>
                Boolean(ex.archived) === Boolean(filters.archived) &&
                (!filters.muscleGroup || ex.primaryMuscleGroup === filters.muscleGroup) &&
                (!filters.equipment || ex.equipment === filters.equipment),
        )
        .map((ex) => ({ ex, score: match(ex) }))
        .filter((x) => x.score < 4)
        .sort((a, b) => a.score - b.score)
        .map((x) => x.ex);
};

export class StaleExerciseError extends Error {
    constructor() {
        super(msg('Hareket değişti. Son sürümü açıp tekrar dene.'));
    }
}

// Compare the snapshot the user actually saw. Background sync may have updated
// the remote revision while the edit sheet was open, even with equal timestamps.
export const saveCustomExercise = async (
    exercise: ExerciseMetadata,
    initial?: ExerciseMetadata,
): Promise<void> => {
    const prior = db.getFirstSync<ExerciseRow>('SELECT * FROM exercises WHERE id=?', exercise.id);
    if (
        (prior && !prior.isCustom) ||
        DEFAULT_EXERCISES.some((e) => e.id === exercise.id) ||
        canonicalId(exercise.id) !== exercise.id
    )
        throw Error(msg('Katalog hareketi değiştirilemez.'));
    if (
        initial
            ? !prior ||
              prior.id !== initial.id ||
              prior.updatedAt !== initial.updatedAt ||
              prior.name !== initial.name ||
              prior.primaryMuscleGroup !== initial.primaryMuscleGroup ||
              (prior.instructions ?? '') !== (initial.instructions ?? '') ||
              Boolean(prior.archived) !== Boolean(initial.archived)
            : !!prior
    )
        throw new StaleExerciseError();
    const name = exercise.name.trim();
    if (!name || name.length > 100 || (exercise.instructions?.length ?? 0) > 2000)
        throw Error(msg('Adı veya notları kontrol et.'));
    const e = { ...exercise, name, isCustom: true, updatedAt: new Date().toISOString() };
    if (prior) {
        e.measurement = prior.measurement ?? (prior.equipment === 'BODYWEIGHT' ? 'body' : 'strength');
        e.equipment = prior.equipment;
        e.loadPattern = prior.loadPattern ?? 'standard';
    }
    db.withTransactionSync(() => {
        db.runSync(
            `INSERT INTO exercises (id,name,primaryMuscleGroup,primaryMuscles,secondaryMuscles,equipment,category,
            idealRepsMin,idealRepsMax,isBilateral,instructions,createdAt,updatedAt,isCustom,measurement,loadPattern,archived)
            VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,1,?,?,?) ON CONFLICT(id) DO UPDATE SET
            name=excluded.name,primaryMuscleGroup=excluded.primaryMuscleGroup,instructions=excluded.instructions,
            updatedAt=excluded.updatedAt,archived=excluded.archived WHERE exercises.isCustom=1`,
            [
                e.id,
                e.name,
                e.primaryMuscleGroup,
                JSON.stringify(e.primaryMuscles),
                JSON.stringify(e.secondaryMuscles ?? []),
                e.equipment,
                e.category,
                e.idealRepsMin,
                e.idealRepsMax,
                e.isBilateral ? 1 : 0,
                e.instructions ?? null,
                e.createdAt,
                e.updatedAt,
                e.measurement ?? null,
                e.loadPattern ?? 'standard',
                e.archived ? 1 : 0,
            ],
        );
        enqueue('exercise', 'update', e.id, e);
    });
};

export const getPersonalRecord = async (exerciseId: string): Promise<PersonalRecord | null> => {
    const row = await db.getFirstAsync<PersonalRecordRow>(
        `SELECT * FROM personal_records WHERE exerciseId = ?`,
        [exerciseId],
    );

    if (!row) return null;

    return {
        exerciseId: row.exerciseId,
        estimatedOneRepMax: row.estimatedOneRepMax,
        maxWeightKg: row.maxWeightKg,
        repsAtMaxWeight: row.repsAtMaxWeight,
        maxReps: row.maxReps,
        weightAtMaxRepsKg: row.weightAtMaxRepsKg,
        maxSessionVolumeKg: row.maxSessionVolumeKg,
        dateAchieved: row.dateAchieved,
    };
};

export const updateExerciseInstructions = async (id: string, instructions: string): Promise<void> => {
    const handle = db;
    const exercise = await getExerciseById(id);
    if (handle !== db || !exercise?.isCustom) throw Error(msg('Kişisel hareket bulunamadı.'));
    await saveCustomExercise({ ...exercise, instructions }, exercise);
};

export const upsertPersonalRecord = async (pr: PersonalRecord): Promise<void> => {
    const exerciseExists = await db.getFirstAsync<{ id: string }>(`SELECT id FROM exercises WHERE id = ?`, [
        pr.exerciseId,
    ]);
    if (!exerciseExists) return;

    await db.runAsync(
        `INSERT INTO personal_records (exerciseId, estimatedOneRepMax, maxWeightKg, repsAtMaxWeight, maxReps, weightAtMaxRepsKg, maxSessionVolumeKg, dateAchieved)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(exerciseId) DO UPDATE SET
            estimatedOneRepMax = excluded.estimatedOneRepMax,
            maxWeightKg = excluded.maxWeightKg,
            repsAtMaxWeight = excluded.repsAtMaxWeight,
            maxReps = excluded.maxReps,
            weightAtMaxRepsKg = excluded.weightAtMaxRepsKg,
            maxSessionVolumeKg = excluded.maxSessionVolumeKg,
            dateAchieved = excluded.dateAchieved`,
        [
            pr.exerciseId,
            pr.estimatedOneRepMax,
            pr.maxWeightKg,
            pr.repsAtMaxWeight,
            pr.maxReps,
            pr.weightAtMaxRepsKg,
            pr.maxSessionVolumeKg,
            pr.dateAchieved,
        ],
    );
};
