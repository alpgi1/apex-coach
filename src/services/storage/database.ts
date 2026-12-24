import { msg } from '../../i18n/language';
import * as SQLite from 'expo-sqlite';

// Keep unowned legacy data intact. Only reuse the original file for its bound owner.
let db: SQLite.SQLiteDatabase;
export let owner = '';
// A historical shared file can be reopened only when its own ownership row
// agrees with the installation marker. A signed-in session alone proves nothing.
export function selectDatabase(userId: string, legacy = false): boolean {
    releaseDatabase();
    if (!/^[a-zA-Z0-9_-]+$/.test(userId) || userId === 'unclaimed' || userId === 'guest')
        throw new Error('Invalid account');
    const file = legacy
        ? 'apex_coach.db'
        : userId === 'coach'
          ? 'apex_account.coach.db'
          : 'apex_' + userId + '.db';
    const next = SQLite.openDatabaseSync(file);
    try {
        if (next.getFirstSync<{ quick_check: string }>('PRAGMA quick_check(1)')?.quick_check !== 'ok')
            throw new Error(msg('Veritabanı denetimi başarısız.'));
        const hasOwner = next.getFirstSync(
            "SELECT 1 FROM sqlite_master WHERE type='table' AND name='account_owner'",
        );
        const bound = hasOwner
            ? next.getFirstSync<{ id: string }>('SELECT id FROM account_owner WHERE slot=1')?.id
            : null;
        if (legacy && bound !== userId) {
            next.closeSync?.();
            return selectDatabase(userId, false);
        }
        if (!bound) {
            if (next.getFirstSync("SELECT 1 FROM sqlite_master WHERE type='table' AND name='workout_sessions'"))
                throw new Error(msg('Bu dosyanın hesap bilgisi doğrulanamadı.'));
            next.execSync(
                'CREATE TABLE IF NOT EXISTS account_owner (slot INTEGER PRIMARY KEY CHECK(slot=1), id TEXT NOT NULL)',
            );
            next.runSync('INSERT OR IGNORE INTO account_owner VALUES (1,?)', userId);
        }
        if (next.getFirstSync<{ id: string }>('SELECT id FROM account_owner WHERE slot=1')?.id !== userId)
            throw new Error(msg('Hesap eşleşmedi'));
        db = next;
        owner = userId;
        initializeDatabase();
        return legacy;
    } catch (error) {
        if (db === next) releaseDatabase();
        else
            try {
                next.closeSync?.();
            } catch {}
        throw error;
    }
}

export function releaseDatabase() {
    const previous = db;
    owner = '';
    db = undefined as unknown as SQLite.SQLiteDatabase;
    try {
        previous?.closeSync?.();
    } catch {
        /* No stale handle is reused after a failed close. */
    }
}

/**
 * Initializes the entire offline-first database schema.
 * This should be called once when the application starts (e.g., in a root layout useEffect).
 */
export const initializeDatabase = () => {
    // We execute the statements synchronously to ensure the schema
    // is fully loaded before any React components try to query it.
    db.execSync(`
        PRAGMA foreign_keys = ON;
        PRAGMA secure_delete = ON;

        -- ==========================================
        -- EXERCISES
        -- ==========================================
        CREATE TABLE IF NOT EXISTS exercises (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            primaryMuscleGroup TEXT NOT NULL,
            primaryMuscles TEXT NOT NULL,     -- JSON array stored as string
            secondaryMuscles TEXT,            -- JSON array stored as string
            equipment TEXT NOT NULL,
            category TEXT NOT NULL,           -- 'COMPOUND', 'ISOLATION', etc.
            idealRepsMin INTEGER NOT NULL DEFAULT 5,
            idealRepsMax INTEGER NOT NULL DEFAULT 10,
            isBilateral INTEGER NOT NULL,     -- SQLite doesn't have native booleans (0 or 1)
            instructions TEXT,
            videoUrl TEXT,
            createdAt TEXT NOT NULL,          -- ISO 8601 string
            updatedAt TEXT NOT NULL,          -- ISO 8601 string
            isCustom INTEGER NOT NULL         -- 0 or 1
        );
        CREATE INDEX IF NOT EXISTS idx_exercises_primary_muscle ON exercises(primaryMuscleGroup);

        -- ==========================================
        -- WORKOUT SESSIONS
        -- ==========================================
        CREATE TABLE IF NOT EXISTS workout_sessions (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            startTime TEXT NOT NULL,          -- ISO 8601 string
            endTime TEXT,                     -- Nullable for active workouts
            volumeKg REAL NOT NULL DEFAULT 0,
            bodyweightKg REAL,
            notes TEXT,
            averageRPE REAL
        );
        CREATE INDEX IF NOT EXISTS idx_workout_sessions_start_time ON workout_sessions(startTime);

        -- ==========================================
        -- EXERCISE LOGS
        -- (A specific exercise performed within a session)
        -- ==========================================
        CREATE TABLE IF NOT EXISTS exercise_logs (
            id TEXT PRIMARY KEY,
            sessionId TEXT NOT NULL,
            exerciseId TEXT NOT NULL,
            "order" INTEGER NOT NULL,
            notes TEXT,
            FOREIGN KEY (sessionId) REFERENCES workout_sessions(id) ON DELETE CASCADE,
            FOREIGN KEY (exerciseId) REFERENCES exercises(id) ON DELETE RESTRICT
        );
        CREATE INDEX IF NOT EXISTS idx_exercise_logs_session_id ON exercise_logs(sessionId);
        CREATE INDEX IF NOT EXISTS idx_exercise_logs_exercise_id ON exercise_logs(exerciseId);

        -- ==========================================
        -- WORKOUT SETS
        -- (Individual attempts within an exercise log)
        -- ==========================================
        CREATE TABLE IF NOT EXISTS workout_sets (
            id TEXT PRIMARY KEY,
            exerciseLogId TEXT NOT NULL,
            setNumber INTEGER NOT NULL,
            weightKg REAL NOT NULL,
            reps INTEGER NOT NULL,
            rpe REAL,
            setType TEXT NOT NULL,            -- 'WARMUP', 'WORKING', 'DROP', 'FAILURE'
            restDurationSeconds INTEGER,
            isCompleted INTEGER NOT NULL DEFAULT 0,
            FOREIGN KEY (exerciseLogId) REFERENCES exercise_logs(id) ON DELETE CASCADE
        );
        CREATE INDEX IF NOT EXISTS idx_workout_sets_log_id ON workout_sets(exerciseLogId);

        -- ==========================================
        -- PERSONAL RECORDS
        -- (Snapshot of highest lifetime achievements per lift)
        -- ==========================================
        CREATE TABLE IF NOT EXISTS personal_records (
            exerciseId TEXT PRIMARY KEY,
            estimatedOneRepMax REAL NOT NULL,
            maxWeightKg REAL NOT NULL,
            repsAtMaxWeight INTEGER NOT NULL,
            maxReps INTEGER NOT NULL,
            weightAtMaxRepsKg REAL NOT NULL,
            maxSessionVolumeKg REAL NOT NULL,
            dateAchieved TEXT NOT NULL,       -- ISO 8601 string
            FOREIGN KEY (exerciseId) REFERENCES exercises(id) ON DELETE CASCADE
        );

        -- ==========================================
        -- WORKOUT TEMPLATES
        -- ==========================================
        CREATE TABLE IF NOT EXISTS workout_templates (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            description TEXT,
            primaryMuscleGroups TEXT NOT NULL,  -- JSON array
            createdAt TEXT NOT NULL,
            updatedAt TEXT NOT NULL
        );

        -- ==========================================
        -- TEMPLATE EXERCISES
        -- ==========================================
        CREATE TABLE IF NOT EXISTS template_exercises (
            id TEXT PRIMARY KEY,
            templateId TEXT NOT NULL,
            exerciseId TEXT NOT NULL,
            "order" INTEGER NOT NULL,
            targetSets INTEGER NOT NULL,
            targetRepsMin INTEGER NOT NULL,
            targetRepsMax INTEGER NOT NULL,
            targetRpe REAL,
            restTargetSeconds INTEGER,
            FOREIGN KEY (templateId) REFERENCES workout_templates(id)
                ON DELETE CASCADE,
            FOREIGN KEY (exerciseId) REFERENCES exercises(id)
                ON DELETE RESTRICT
        );

        CREATE INDEX IF NOT EXISTS idx_template_exercises_template_id
            ON template_exercises(templateId);

        -- ==========================================
        -- CHAT CONVERSATIONS
        -- ==========================================
        CREATE TABLE IF NOT EXISTS chat_conversations (
            id TEXT PRIMARY KEY,
            title TEXT NOT NULL,
            createdAt TEXT NOT NULL,
            updatedAt TEXT NOT NULL
        );

        -- ==========================================
        -- CHAT MESSAGES
        -- ==========================================
        CREATE TABLE IF NOT EXISTS chat_messages (
            id TEXT PRIMARY KEY,
            conversationId TEXT NOT NULL,
            role TEXT NOT NULL,
            content TEXT NOT NULL,
            timestamp TEXT NOT NULL,
            FOREIGN KEY (conversationId) REFERENCES chat_conversations(id) ON DELETE CASCADE
        );
        CREATE INDEX IF NOT EXISTS idx_chat_messages_conversation ON chat_messages(conversationId);
        CREATE TABLE IF NOT EXISTS chat_pending (
            messageId TEXT PRIMARY KEY REFERENCES chat_messages(id) ON DELETE CASCADE,
            approval TEXT NOT NULL
        );

        -- ==========================================
        -- BODY WEIGHT LOGS
        -- ==========================================
        CREATE TABLE IF NOT EXISTS body_weight_logs (
            id TEXT PRIMARY KEY,
            date TEXT NOT NULL UNIQUE,    -- date-only "YYYY-MM-DD", one entry per day
            weightKg REAL NOT NULL,
            notes TEXT,
            createdAt TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_body_weight_logs_date ON body_weight_logs(date);

        -- ==========================================
        -- DELETED WORKOUT IDS
        -- (Prevents re-insertion from backend sync after local deletion)
        -- ==========================================
        CREATE TABLE IF NOT EXISTS deleted_workout_ids (
            id TEXT PRIMARY KEY,
            deletedAt TEXT NOT NULL
        );
    `);

    db.withTransactionSync(() => {
        const add = (table: string, field: string, type: string) => {
            if (!db.getAllSync<{ name: string }>(`PRAGMA table_info(${table})`).some((c) => c.name === field))
                db.execSync(`ALTER TABLE ${table} ADD COLUMN ${field} ${type}`);
        };
        add('exercises', 'gifUrl', 'TEXT');
        add('exercises', 'favorite', 'INTEGER NOT NULL DEFAULT 0');
        add('exercises', 'archived', 'INTEGER NOT NULL DEFAULT 0');
        add('exercises', 'measurement', 'TEXT');
        add('exercises', 'loadPattern', 'TEXT');
        add('workout_sessions', 'skippedTargets', 'TEXT');
        add('template_exercises', 'targetWeightKg', 'REAL');
        add('template_exercises', 'targetDurationSec', 'INTEGER');
        add('template_exercises', 'targetDistanceM', 'REAL');
        add('workout_sets', 'metric', 'TEXT');
        add('exercise_logs', 'planTarget', 'TEXT');
        add('exercise_logs', 'station', 'TEXT');
        db.execSync('CREATE INDEX IF NOT EXISTS idx_logs_history ON exercise_logs(exerciseId,station,sessionId); CREATE INDEX IF NOT EXISTS idx_session_history ON workout_sessions(startTime DESC,id DESC);');
        add('body_weight_logs', 'zone', 'TEXT');
        db.execSync(`
            CREATE TABLE IF NOT EXISTS active_draft (slot INTEGER PRIMARY KEY CHECK(slot=1), body TEXT NOT NULL);
            CREATE TABLE IF NOT EXISTS pending (
                seq INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT NOT NULL, localId TEXT NOT NULL,
                operation TEXT NOT NULL, payload TEXT NOT NULL, attempts INTEGER DEFAULT 0
            );
            CREATE TABLE IF NOT EXISTS conflicts(
                kind TEXT NOT NULL, localId TEXT NOT NULL, payload TEXT NOT NULL, remote TEXT NOT NULL,
                PRIMARY KEY(kind,localId)
            );
            CREATE TABLE IF NOT EXISTS remote_ids (
                kind TEXT NOT NULL, localId TEXT NOT NULL, remoteId TEXT NOT NULL, modified TEXT,
                PRIMARY KEY(kind,localId), UNIQUE(kind,remoteId)
            );
            CREATE TABLE IF NOT EXISTS deleted_ids (
                kind TEXT NOT NULL, id TEXT NOT NULL, PRIMARY KEY(kind,id)
            );
            INSERT OR IGNORE INTO deleted_ids SELECT 'workout',id FROM deleted_workout_ids;
            CREATE INDEX IF NOT EXISTS pending_object ON pending(kind,localId);
            CREATE TABLE IF NOT EXISTS app_meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
        `);
        add('pending', 'failure', 'TEXT');
        add('pending', 'operationId', 'TEXT');
    });
};

export function clearAllData() {
    db.withTransactionSync(() => {
        db.execSync(`
            DELETE FROM chat_pending;
            DELETE FROM chat_messages;
            DELETE FROM chat_conversations;
            DELETE FROM workout_templates;
            DELETE FROM personal_records;
            DELETE FROM workout_sessions;
            DELETE FROM body_weight_logs;
            DELETE FROM deleted_workout_ids;
            DELETE FROM active_draft;
            DELETE FROM pending;
            DELETE FROM conflicts;
            DELETE FROM remote_ids;
            DELETE FROM deleted_ids;
            DELETE FROM app_meta;
            DELETE FROM exercises WHERE isCustom=1;
            UPDATE exercises SET favorite=0;
        `);
    });
}

export { db as default };
