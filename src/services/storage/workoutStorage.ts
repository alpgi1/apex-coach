import { msg } from '../../i18n/language';
import type { ExerciseLog, WorkoutSession, WorkoutSet } from '../../types/workout.types';
import type { WorkoutResponse } from '../api/workoutApi';
import db from './database';
import { canonicalId } from './defaultExercises';
import { blocked, enqueue, erase, remember } from './outbox';

function insertSession(s: WorkoutSession) {
    db.runSync(
        `INSERT INTO workout_sessions(id,name,startTime,endTime,volumeKg,bodyweightKg,notes,averageRPE,skippedTargets)
        VALUES(?,?,?,?,?,?,?,?,?)`,
        [
            s.id,
            s.name,
            s.startTime,
            s.endTime ?? null,
            s.volumeKg,
            s.bodyweightKg ?? null,
            s.notes ?? null,
            s.averageRPE ?? null,
            s.skipped?.length ? JSON.stringify(s.skipped) : null,
        ],
    );
    for (const [order, log] of s.logs.entries()) {
        db.runSync(
            `INSERT INTO exercise_logs(id,sessionId,exerciseId,"order",notes,planTarget,station) VALUES(?,?,?,?,?,?,?)`,
            log.id,
            s.id,
            canonicalId(log.exerciseId),
            log.order ?? order,
            log.notes ?? null,
            log.target ? JSON.stringify(log.target) : null,
            log.station?.trim() || null,
        );
        for (const set of log.sets) {
            db.runSync(
                `INSERT INTO workout_sets(id,exerciseLogId,setNumber,weightKg,reps,rpe,setType,restDurationSeconds,isCompleted,metric)
                VALUES(?,?,?,?,?,?,?,?,?,?)`,
                [
                    set.id,
                    log.id,
                    set.setNumber,
                    set.weightKg,
                    set.reps,
                    set.rpe ?? null,
                    set.setType,
                    set.restDurationSeconds ?? null,
                    set.isCompleted ? 1 : 0,
                    set.metric ? JSON.stringify(set.metric) : null,
                ],
            );
        }
    }
}

export async function saveWorkoutSession(s: WorkoutSession) {
    if (!s.logs.length || !s.logs.every((log) => log.sets.length && log.sets.every((set) => set.isCompleted)))
        throw new Error(msg('Onaylanmamış set'));
    db.withTransactionSync(() => {
        insertSession(s);
        enqueue('workout', 'create', s.id, s);
        db.runSync('DELETE FROM active_draft WHERE slot=1');
    });
}

type StoredLog = Omit<ExerciseLog, 'sets'> & { sessionId: string; planTarget?: string };
type StoredSet = Omit<WorkoutSet, 'metric' | 'isCompleted'> & {
    exerciseLogId: string;
    metric?: string;
    isCompleted: number;
};

function readSkipped(text?: string): WorkoutSession['skipped'] {
    if (!text) return;
    try {
        const values: unknown = JSON.parse(text);
        if (Array.isArray(values))
            return values
                .map((v) => readTarget(JSON.stringify(v)))
                .filter((v): v is NonNullable<typeof v> => !!v && typeof v.exerciseId === 'string');
    } catch {
        /* Optional targets may come from older clients. */
    }
}

async function readSessions(
    id?: string,
    limit = -1,
    offset = 0,
    where = '',
    bindings: (number | string | null)[] = [],
) {
    const database = db;
    const query = `SELECT * FROM workout_sessions ${id ? 'WHERE id=?' : where} ORDER BY startTime DESC,id DESC LIMIT ? OFFSET ?`;
    const args = id ? [id, limit, offset] : [...bindings, limit, offset];
    const rows = await database.getAllAsync<WorkoutSession & { skippedTargets?: string }>(query, args);
    if (!rows.length) return [];
    // Three reads independent of the page size, including on SQLite builds with a low variable limit.
    const logsQuery = `SELECT * FROM exercise_logs WHERE sessionId IN (SELECT id FROM (${query}))`;
    const logs = await database.getAllAsync<StoredLog>(logsQuery + ' ORDER BY "order",id', args);
    const sets = await database.getAllAsync<StoredSet>(
        `SELECT * FROM workout_sets WHERE exerciseLogId IN
        (SELECT id FROM (${logsQuery})) ORDER BY setNumber,id`,
        args,
    );
    const sessions = new Map<string, WorkoutSession>(),
        indexed = new Map<string, ExerciseLog>();
    for (const { skippedTargets, ...s } of rows)
        sessions.set(s.id, { ...s, skipped: readSkipped(skippedTargets), logs: [] });
    for (const { sessionId, planTarget, ...l } of logs) {
        const log: ExerciseLog = { ...l, sets: [], target: readTarget(planTarget) };
        indexed.set(l.id, log);
        sessions.get(sessionId)?.logs.push(log);
    }
    for (const { exerciseLogId, metric, isCompleted, ...set } of sets)
        indexed.get(exerciseLogId)?.sets.push({
            ...set,
            isCompleted: !!isCompleted,
            metric: metric ? JSON.parse(metric) : undefined,
        });
    return Array.from(sessions.values());
}

export const getWorkoutHistory = (limit = -1, offset = 0) => readSessions(undefined, limit, offset);
export const getWorkoutSessionById = async (id: string) => (await readSessions(id, 1))[0] ?? null;
export async function deleteWorkoutSession(id: string) {
    db.withTransactionSync(() => erase('workout', id));
}

function readTarget(raw?: string) {
    if (raw)
        try {
            const target = JSON.parse(raw);
            if (
                target &&
                Number.isInteger(target.targetSets) &&
                target.targetSets > 0 &&
                target.targetSets <= 100 &&
                (target.targetRepsMin == null || Number.isInteger(target.targetRepsMin)) &&
                (target.skipReason == null || typeof target.skipReason === 'string') &&
                (target.replacedExerciseName == null || typeof target.replacedExerciseName === 'string')
            )
                return target as ExerciseLog['target'];
        } catch {
            /* An invalid optional plan must not block the rest of the page. */
        }
    return undefined;
}

export async function upsertWorkoutsFromBackend(workouts: WorkoutResponse[]) {
    db.withTransactionSync(() => {
        for (const w of workouts) {
            const id = w.clientId || w.id;
            if (blocked('workout', id, w.id)) continue;
            remember('workout', id, w.id);
            if (db.getFirstSync('SELECT 1 FROM workout_sessions WHERE id=?', id)) continue;
            const logs = w.logs.map(({ planTarget, ...l }) => ({ ...l, target: readTarget(planTarget) }));
            insertSession({
                ...w,
                id,
                logs,
                skipped: readSkipped(w.skippedTargets),
                averageRPE: w.averageRpe ?? null,
            });
        }
    });
}

export function saveDraft(session: WorkoutSession | null) {
    if (session) db.runSync('INSERT OR REPLACE INTO active_draft VALUES(1,?)', JSON.stringify(session));
    else db.runSync('DELETE FROM active_draft');
}

export function readDraft(): WorkoutSession | null {
    const row = db.getFirstSync<{ body: string }>('SELECT body FROM active_draft WHERE slot=1');
    return row ? JSON.parse(row.body) : null;
}

const finished = `endTime IS NOT NULL AND EXISTS (
 SELECT 1 FROM exercise_logs l JOIN workout_sets w ON w.exerciseLogId=l.id
 WHERE l.sessionId=workout_sessions.id AND w.isCompleted=1
 AND w.setType IN ('WORKING','DROP') AND (w.reps>0 OR w.metric IS NOT NULL))`;

function localWeek(date: Date) {
    const start = new Date(date.getFullYear(), date.getMonth(), date.getDate() - ((date.getDay() + 6) % 7));
    const end = new Date(start);
    end.setDate(start.getDate() + 7);
    return [start.toISOString(), end.toISOString()];
}

export async function getWorkoutCount() {
    return db.getFirstSync<{ n: number }>(`SELECT count(*) n FROM workout_sessions WHERE ${finished}`)?.n ?? 0;
}
const inWindow = 'julianday(startTime)>=julianday(?) AND julianday(startTime)<julianday(?)';
export async function getWeeklyWorkoutCount(date = new Date()) {
    return (
        db.getFirstSync<{ n: number }>(
            `SELECT count(*) n FROM workout_sessions WHERE ${finished} AND ${inWindow}`,
            localWeek(date),
        )?.n ?? 0
    );
}

export function getRecentExerciseHistory(exerciseId: string, limit = 24, station?: string) {
    return readSessions(
        undefined,
        limit,
        0,
        `WHERE EXISTS (
        SELECT 1 FROM exercise_logs l JOIN workout_sets w ON w.exerciseLogId=l.id
        WHERE l.sessionId=workout_sessions.id AND l.exerciseId=? AND (? IS NULL OR coalesce(l.station,'')=? COLLATE NOCASE) AND w.isCompleted=1 AND w.setType='WORKING')`,
        [canonicalId(exerciseId), station == null ? null : station.trim(), station?.trim() ?? ''],
    );
}

export function getWorkoutWindow(date: Date) {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    start.setDate(start.getDate() - 34);
    return readSessions(
        undefined,
        -1,
        0,
        `WHERE (${inWindow}) OR julianday(startTime)>=julianday(?) OR
        id IN (SELECT id FROM workout_sessions ORDER BY startTime DESC,id DESC LIMIT 3)`,
        [...localWeek(date), start.toISOString()],
    );
}
export function getRecentWeek() {
    const start = new Date();
    start.setDate(start.getDate() - 7);
    return readSessions(undefined, -1, 0, `WHERE ${inWindow}`, [
        start.toISOString(),
        new Date(Date.now() + 1).toISOString(),
    ]);
}
export async function getWorkoutTotals() {
    const start = new Date();
    start.setDate(start.getDate() - 56);
    return db.getAllAsync<Pick<WorkoutSession, 'startTime' | 'volumeKg'>>(
        'SELECT startTime, volumeKg FROM workout_sessions WHERE julianday(startTime)>=julianday(?)',
        [start.toISOString()],
    );
}

export function getExerciseTotals() {
    return db.getAllAsync<{ exerciseId: string; sets: number; volume: number }>(
        `SELECT l.exerciseId, count(*) sets, sum(w.weightKg*w.reps) volume
          FROM workout_sets w JOIN exercise_logs l ON w.exerciseLogId=l.id
          WHERE w.isCompleted=1 AND w.setType IN ('WORKING','DROP') AND (w.reps>0 OR w.metric IS NOT NULL)
          AND COALESCE(w.metric,'') NOT LIKE '%"cardio"%'
          GROUP BY l.exerciseId`,
    );
}
