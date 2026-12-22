// Node 24. Real SQLite, synthetic accounts and a deterministic in-process HTTP transport.
// Load the app's TypeScript without installing a second runtime or starting Expo.
const { DatabaseSync } = require('node:sqlite');
const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');
const ts = require('typescript');
const Module = require('node:module');
const { randomUUID } = require('node:crypto');
const databases = new Map();
let readCount = 0;
function openDatabaseSync(file) {
    if (!databases.has(file)) databases.set(file, new DatabaseSync(':memory:'));
    const native = databases.get(file);
    const db = {
        execSync: (sql) => native.exec(sql),
        runSync: (sql, ...args) => native.prepare(sql).run(...args.flat()),
        getFirstSync: (sql, ...args) => native.prepare(sql).get(...args.flat()) ?? null,
        getAllSync: (sql, ...args) => native.prepare(sql).all(...args.flat()),
        prepareSync(sql) {
            const stmt = native.prepare(sql);
            return { executeSync: (args) => stmt.run(...args), finalizeSync() {} };
        },
        withTransactionSync(task) {
            native.exec('BEGIN');
            try {
                task();
                native.exec('COMMIT');
            } catch (error) {
                native.exec('ROLLBACK');
                throw error;
            }
        },
        getAllAsync: async (...args) => {
            readCount++;
            return db.getAllSync(...args);
        },
        getFirstAsync: async (...args) => db.getFirstSync(...args),
        runAsync: async (...args) => db.runSync(...args),
    };
    return db;
}
const session = { user: { id: 'local' }, access_token: 'test-only' };
process.env.EXPO_PUBLIC_API_BASE_URL = 'https://fixture.invalid';
const originalLoad = Module._load;
Module._load = function (id, ...args) {
    if (id === 'expo-sqlite') return { openDatabaseSync };
    if (id === 'expo-crypto') return { randomUUID };
    if (id.endsWith('/store/authStore')) return { useAuthStore: { getState: () => ({ session }) } };
    return originalLoad.call(this, id, ...args);
};
require.extensions['.ts'] = (m, file) => {
    const { outputText } = ts.transpileModule(fs.readFileSync(file, 'utf8'), {
        compilerOptions: {
            target: ts.ScriptTarget.ES2022,
            module: ts.ModuleKind.CommonJS,
            esModuleInterop: true,
        },
    });
    m._compile(outputText, file);
};
const storage = require('../src/services/storage/database.ts');
const exercise = require('../src/services/storage/exerciseStorage.ts');
const { oldIds, DEFAULT_EXERCISES } = require('../src/services/storage/defaultExercises.ts');
const { applyCatalog } = require('../src/services/api/exerciseApi.ts');
const workouts = require('../src/services/storage/workoutStorage.ts');
const plans = require('../src/services/storage/templateStorage.ts');
const weights = require('../src/services/storage/weightStorage.ts');
const {
    parseMeasuredSet,
    displayLoad,
    activeSeconds,
    pace,
    activityMetrics,
} = require('../src/utils/setEntry.ts');
const { finalizeWorkout } = require('../src/utils/finalizeWorkout.ts');
const { computeWeeklyMuscleHeatmap } = require('../src/services/analytics/computeAnalytics.ts');
const { personalBests } = require('../src/services/analytics/records.ts');
const { recentAdvice } = require('../src/utils/progressionLogic.ts');
const { syncNow, useSync } = require('../src/services/sync.ts');
const { useWorkoutStore } = require('../src/store/workoutStore.ts');
const ex = (name) => DEFAULT_EXERCISES.find((e) => e.name === name);
const fixtures = require('../docs/audit/olcum-ornekleri.json').cases;
const names = [
    'Dumbbell Bench Press',
    'Dumbbell Bench Press',
    'Dumbbell Bench Press',
    'Barbell Bench Press',
    'Goblet Squat',
    'One Arm Dumbbell Row',
    'Dumbbell Curl',
    'Dumbbell Lunge',
    'Pull Up',
    'Pull Up',
    'Assisted Pull Up',
    'Plank',
    "Farmer's Walk",
    'Running',
    'Walking',
];
assert.equal(fixtures.length, names.length);
const values = [];
for (const [index, { name, input: i, expected }] of fixtures.entries()) {
    test(name, () => {
        const duration = i.seconds ?? activeSeconds(i.grossMin * 60000, i.pauseMin * 60000);
        const d = {
            weight: String(i.kgPerHand ?? i.kgTotal ?? i.kgSingle ?? i.addedKg ?? i.assistanceKg ?? ''),
            reps: String(i.reps ?? i.left ?? i.totalReps ?? ''),
            right: String(i.right ?? ''),
            minutes: i.grossMin ? String(duration / 60) : '',
            seconds: String(i.seconds ?? 0),
            distance: String(i.km ?? i.metres ?? ''),
        };
        const actual = parseMeasuredSet(d, ex(names[index]), i.kgPerHand != null && i.totalReps == null, 'KG');
        assert.ok(actual, name);
        const { metric: m, reps, weightKg } = actual;
        const result = {
            reps,
            assistanceKg: m.assistanceKg,
            durationSec: m.durationSec,
            activeSeconds: m.durationSec,
            paceSecPerKm: pace(m.durationSec, m.distanceM),
            loadDistanceKgM: weightKg * m.distanceM,
            externalVolumeKg: m.kind === 'assisted' ? null : weightKg * reps,
        };
        for (const [k, v] of Object.entries(expected)) assert.equal(result[k], v, k);
        values[index] = actual;
    });
}
const now = new Date().toISOString();
const build = (id = randomUUID(), exerciseId = ex('Pull Up').id, measurement = { reps: 5, weightKg: 0 }) => ({
    id,
    name: 'Test',
    startTime: now,
    endTime: now,
    volumeKg: 0,
    notes: 'session',
    bodyweightKg: 65,
    averageRPE: 7,
    logs: [
        {
            id: randomUUID(),
            exerciseId,
            notes: 'log',
            order: 0,
            target: { targetSets: 3 },
            sets: [
                {
                    id: randomUUID(),
                    setType: 'WORKING',
                    setNumber: 1,
                    isCompleted: true,
                    rpe: 7,
                    restDurationSeconds: 45,
                    ...measurement,
                },
            ],
        },
    ],
});
async function login(id) {
    session.user = { id };
    storage.selectDatabase(id);
    await exercise.seedExercises();
    return storage.default;
}
test('kg and lb round trip, invalid and ambiguous measurements', () => {
    const press = ex(names[0]);
    assert.equal(
        displayLoad(parseMeasuredSet({ weight: '35', reps: '8' }, press, true, 'LBS').weightKg, 'LBS'),
        '70',
    );
    for (const [n, d, pair] of [
        ['Plank', { seconds: '0' }],
        ['Running', { minutes: '12', seconds: '60' }],
        ['Running', { minutes: '1', distance: '-1' }],
        ['One Arm Dumbbell Row', { weight: '10', reps: '5' }],
        ['Pull Up', { weight: '', reps: '0' }],
        ['Goblet Squat', { weight: '15', reps: '5' }, true],
        ['Assisted Pull Up', { weight: '0', reps: '5' }],
    ])
        assert.equal(parseMeasuredSet(d, ex(n), !!pair, 'KG'), null);
});
test('catalog aliases, guide identity, favorites, Turkish search and partial refresh', async () => {
    const db = await login('catalog');
    assert.equal((await exercise.getAllExercises()).length, 190);
    assert.equal(new Set(DEFAULT_EXERCISES.map((e) => e.name)).size, 190);
    for (const [old, id] of Object.entries(oldIds)) assert.equal((await exercise.getExerciseById(old)).id, id);
    assert.ok((await exercise.getExerciseById(ex('Cable Fly').id)).instructions.startsWith('Kablo'));
    assert.equal((await exercise.searchExercises({ name: 'kardiyo' })).length, 5);
    assert.equal((await exercise.searchExercises({ name: 'şınav' }))[0].name, 'Push Up');
    const id = ex('Push Up').id;
    await exercise.toggleFavorite(id);
    await workouts.saveWorkoutSession(build('partial', id));
    applyCatalog([ex('Walking')]);
    assert.equal((await exercise.getAllExercises())[0].id, id);
    assert.equal(db.getAllSync('PRAGMA foreign_key_check').length, 0);
    assert.ok(await exercise.getExerciseById(id));
});
test('draft recovery, atomic failure and account separation', async () => {
    const db = await login('account1');
    const s = build('session');
    workouts.saveDraft(s);
    await assert.rejects(
        workouts.saveWorkoutSession({ ...s, logs: [s.logs[0], build('bad', 'missing').logs[0]] }),
    );
    assert.equal((await workouts.getWorkoutHistory()).length, 0);
    assert.equal(db.getFirstSync('SELECT COUNT(*) n FROM pending').n, 0);
    await login('account2');
    assert.equal(workouts.readDraft(), null);
    await login('account1');
    assert.deepEqual(workouts.readDraft(), s);
    await workouts.saveWorkoutSession(s);
    assert.equal(workouts.readDraft(), null);
    await login('account2');
    assert.equal((await workouts.getWorkoutHistory()).length, 0);
    await login('account1');
    assert.equal(storage.default.getFirstSync('SELECT COUNT(*) n FROM pending').n, 1);
});
test('15 metric records survive database and payload round trips', async () => {
    await login('roundtrip');
    const logs = values.map((m, i) => ({ ...build(undefined, ex(names[i]).id, m).logs[0], order: i }));
    const session = finalizeWorkout({ ...build(), logs });
    await workouts.saveWorkoutSession(session);
    const saved = (await workouts.getWorkoutHistory())[0];
    const { postWorkout } = require('../src/services/api/workoutApi.ts');
    let payload;
    global.fetch = async (url, { body }) => {
        payload = JSON.parse(body);
        return Response.json({ data: { id: 'server' } });
    };
    await postWorkout(saved);
    assert.deepEqual(
        payload.logs.map((l) => l.sets[0].metric),
        values.map((v) => v.metric),
    );
    assert.equal(saved.logs[0].sets[0].restDurationSeconds, 45);
    assert.equal(saved.averageRPE, 7);
    assert.equal(payload.clientId, session.id);
    assert.equal(saved.logs[0].target.targetSets, 3);
    const summary = activityMetrics(build('cardio', ex('Running').id, values[13]), 15, 'KG');
    assert.equal(summary.duration, 720);
    assert.equal(summary.value, '2 km');
});
test('templates allow equal names, fixed ranges and preserve prior version after failure', async () => {
    await login('plans');
    const plan = {
        id: randomUUID(),
        name: 'Plan',
        primaryMuscleGroups: [],
        createdAt: now,
        updatedAt: now,
        exercises: [
            {
                id: randomUUID(),
                exerciseId: ex('Goblet Squat').id,
                order: 0,
                targetRepsMin: 8,
                targetSets: 3,
                targetWeightKg: 12.5,
            },
        ],
    };
    await plans.saveTemplate(plan);
    const other = { ...plan, id: randomUUID(), exercises: [{ ...plan.exercises[0], id: randomUUID() }] };
    await plans.saveTemplate(other);
    await assert.rejects(
        plans.updateTemplate({ ...plan, exercises: [{ ...plan.exercises[0], targetRepsMax: 7 }] }),
    );
    const saved = await plans.getTemplateById(plan.id);
    assert.equal(saved.exercises[0].targetRepsMax, 8);
    assert.equal(saved.exercises[0].targetWeightKg, 12.5);
    assert.equal((await plans.getAllTemplates()).length, 2);
    await plans.deleteTemplate(other.id);
    assert.equal((await plans.getAllTemplates()).length, 1);
});

function http(data) {
    return Response.json({ data });
}
const emptyEndpoint = (url) =>
    url.endsWith('/deletions')
        ? Response.json([])
        : url.includes('/workouts?')
          ? http({ content: [], last: true })
          : http([]);
test('501 remote sessions with identical timestamps, 6 pages, three SQL reads', async () => {
    const db = await login('pages');
    const dataset = Array.from({ length: 501 }, () => ({ ...build(), averageRpe: 7 }));
    const pages = [];
    global.fetch = async (url) => {
        if (!url.includes('/workouts?')) return emptyEndpoint(url);
        const page = Number(new URL(url).searchParams.get('page'));
        pages.push(page);
        return http({ content: dataset.slice(page * 100, (page + 1) * 100), last: page === 5 });
    };
    await syncNow();
    assert.equal(useSync.getState().failed, false);
    assert.deepEqual(pages, [0, 1, 2, 3, 4, 5]);
    readCount = 0;
    const rows = await workouts.getWorkoutHistory();
    assert.equal(rows.length, 501);
    assert.equal(readCount, 3);
    assert.deepEqual(rows[0].logs[0].sets[0].rpe, 7);
    assert.equal(rows[0].logs[0].notes, 'log');
    assert.equal(rows[0].bodyweightKg, 65);
    assert.equal(rows[0].averageRPE, 7);
    assert.equal((await workouts.getWorkoutHistory(10, 500)).length, 1);
    assert.equal(db.getAllSync('PRAGMA foreign_key_check').length, 0);
});
test('offline create, restart, response lost, remote id mapping, deletion and stale fetch', async () => {
    const db = await login('jobs');
    const saved = build();
    await workouts.saveWorkoutSession(saved);
    const requests = [];
    global.fetch = async (url, options) => {
        if (options.method === 'POST') {
            requests.push(JSON.parse(options.body).clientId);
            if (requests.length === 1) throw Error('lost');
            return http({ id: 'server-id' });
        }
        if (options.method === 'DELETE') {
            requests.push(url.split('/').at(-1));
            return new Response(null, { status: 204 });
        }
        if (url.includes('/workouts?'))
            return http({ content: [{ ...saved, id: 'server-id', clientId: saved.id }] });
        return emptyEndpoint(url);
    };
    await syncNow();
    assert.equal(useSync.getState().failed, true);
    assert.equal(db.getFirstSync('SELECT attempts FROM pending').attempts, 1);
    storage.releaseDatabase();
    await login('jobs');
    await syncNow();
    assert.equal(useSync.getState().pending, 0);
    assert.equal((await workouts.getWorkoutHistory()).length, 1);
    await workouts.deleteWorkoutSession(saved.id);
    await syncNow();
    assert.deepEqual(requests, [saved.id, saved.id, 'server-id']);
    assert.equal((await workouts.getWorkoutHistory()).length, 0);
    assert.equal(useSync.getState().pending, 0);
});
test('remote deletion wins over a stale workout page', async () => {
    await login('remoteDeletion');
    const saved = { ...build(), clientId: 'local' };
    await workouts.upsertWorkoutsFromBackend([saved]);
    global.fetch = async (url) =>
        url.endsWith('/deletions')
            ? Response.json([{ kind: 'workout', remoteId: saved.id, clientId: 'local' }])
            : url.includes('/workouts?')
              ? http({ content: [saved] })
              : emptyEndpoint(url);
    await syncNow();
    assert.equal((await workouts.getWorkoutHistory()).length, 0);
});
test('active store prevents replacement, delete renumbers sets and exercises', () => {
    const store = useWorkoutStore.getState();
    store.startSession('original');
    store.startSession('overwrite');
    assert.equal(useWorkoutStore.getState().activeSession.name, 'original');
    const log = build().logs[0];
    const next = build().logs[0];
    store.addExerciseLog(log);
    store.addExerciseLog({ ...next, order: 1 });
    store.addSet(next.id, { ...log.sets[0], setNumber: 2 });
    store.removeSet(next.id, next.sets[0].id);
    store.removeLog(log.id);
    const remaining = useWorkoutStore.getState().activeSession.logs[0];
    assert.equal(remaining.order, 0);
    assert.equal(remaining.sets[0].setNumber, 1);
    store.clearSession();
});
test('bodyweight heatmap excludes warmups, incomplete sets and cardio', () => {
    const map = new Map(DEFAULT_EXERCISES.map((e) => [e.id, e]));
    const pull = build();
    const heatmap = () => computeWeeklyMuscleHeatmap([pull], map);
    assert.ok(heatmap().length);
    pull.logs[0].sets[0].setType = 'WARMUP';
    assert.equal(heatmap().length, 0);
    pull.logs[0].sets[0].setType = 'DROP';
    assert.ok(heatmap().length);
    pull.logs[0].sets[0].isCompleted = false;
    assert.equal(heatmap().length, 0);
    assert.deepEqual(computeWeeklyMuscleHeatmap([build('ride', ex('Cycling').id, values[13])], map), []);
});
test('separate max and estimate source sessions, high reps and multi-session advice', () => {
    const id = ex('Barbell Bench Press').id;
    const a = build('heaviest', id, { weightKg: 90, reps: 5 });
    const b = build('estimate', id, { weightKg: 80, reps: 10 });
    const c = build('reps', id, { weightKg: 60, reps: 60 });
    const best = personalBests([a, b, c]);
    assert.equal(best.find((r) => r.category === 'Tahmini 1 TM').sessionId, 'estimate');
    assert.equal(best.find((r) => r.category === 'En yüksek dış yük').sessionId, 'heaviest');
    assert.equal(best.find((r) => r.category === 'En çok tekrar').sessionId, 'reps');
    assert.equal(
        personalBests([c]).some((r) => r.category === 'Tahmini 1 TM'),
        false,
    );
    assert.match(recentAdvice([a], id, 8, 'KG').rationale, /2 seans daha/);
    assert.match(recentAdvice([a, b, c], id, 8, 'KG').rationale, /Son 3/);
});
test('same local day upserts, pending wins, clearing account also removes drafts and chat', async () => {
    const db = await login('clear');
    const chat = require('../src/services/storage/chatStorage.ts');
    const conv = await chat.createConversation();
    await chat.saveChatMessage({ conversationId: conv.id, role: 'user', content: 'test', timestamp: now });
    workouts.saveDraft(build());
    await weights.logWeight(60, '2026-01-02');
    await weights.logWeight(61, '2026-01-02');
    await weights.upsertWeightLogsFromBackend([{ date: '2026-01-02', id: 'remote', weightKg: 59 }]);
    const logs = await weights.getWeightHistory();
    assert.equal(logs.length, 1);
    assert.equal(logs[0].weightKg, 61);
    storage.clearAllData();
    for (const name of [
        'chat_messages',
        'chat_conversations',
        'pending',
        'body_weight_logs',
        'active_draft',
        'app_meta',
    ])
        assert.equal(db.getFirstSync('SELECT COUNT(*) n FROM ' + name).n, 0);
});
test('chat body is bounded and private by default', async () => {
    const { sendChatMessage } = require('../src/services/api/aiApi.ts');
    let payload;
    global.fetch = async (url, { body }) => {
        payload = JSON.parse(body);
        return http({ message: 'reply' });
    };
    const history = Array.from({ length: 80 }, (_, i) => ({
        role: 'user',
        text: String(i) + 'test'.repeat(1000),
    }));
    await sendChatMessage('current', history);
    assert.equal(payload.shareTraining, false);
    assert.equal(payload.conversationHistory.length, 12);
    assert.ok(payload.conversationHistory[0].text.startsWith('68'));
    assert.equal(payload.conversationHistory[0].text.length, 2000);
    assert.deepEqual(Object.keys(payload).sort(), ['conversationHistory', 'message', 'shareTraining']);
});

test('1000 records, 10 cursor pages, deleted head and equal timestamps', async () => {
    await login('cursor');
    const items = Array.from({ length: 1000 }, (_, i) => ({ ...build(String(1000 - i)), averageRpe: 7 }));
    const working = items.slice();
    let calls = 0;
    global.fetch = async (url) => {
        if (!url.includes('/workouts?')) return emptyEndpoint(url);
        const params = new URL(url).searchParams;
        if (calls++ === 1) working.shift();
        const before = params.get('beforeId');
        if (calls > 1) {
            assert.ok(before);
            assert.equal(params.get('beforeTime'), now);
        }
        const start = before ? working.findIndex((s) => s.id === before) + 1 : 0;
        const content = working.slice(start, start + 100);
        return http({ content, last: start + content.length === working.length });
    };
    await syncNow();
    assert.equal(useSync.getState().failed, false);
    assert.equal(calls, 10);
    readCount = 0;
    assert.equal((await workouts.getWorkoutHistory()).length, 1000);
    assert.equal(readCount, 3);
    global.fetch = async (url) =>
        url.endsWith('deletions') ? Response.json([{ kind: 'workout', remoteId: '1000' }]) : emptyEndpoint(url);
    await syncNow();
    assert.equal((await workouts.getWorkoutHistory()).length, 999);
});
test('new account ignores late response from old account', async () => {
    await login('lateA');
    const { startSync } = require('../src/services/sync.ts');
    let resolve;
    global.fetch = () =>
        new Promise((done) => {
            resolve = done;
        });
    const stop = startSync();
    assert.ok(useSync.getState().busy);
    stop();
    storage.releaseDatabase();
    await login('lateB');
    const safe = build('safe');
    await workouts.saveWorkoutSession(safe);
    resolve(Response.json([{ kind: 'workout', remoteId: 'safe' }]));
    await new Promise((done) => setImmediate(done));
    assert.equal((await workouts.getWorkoutHistory())[0].id, 'safe');
    assert.equal(storage.default.getFirstSync('SELECT count(*) n FROM pending').n, 1);
});
test('restart relinks a historical alias and keeps the original load', async () => {
    const db = await login('legacy');
    const [old, id] = Object.entries(oldIds)[0];
    const cols = db
        .getAllSync('PRAGMA table_info(exercises)')
        .map((c) => c.name)
        .filter((x) => x !== 'id')
        .join(',');
    db.runSync(
        'INSERT INTO exercises(id,' + cols + ') SELECT ?,' + cols + ' FROM exercises WHERE id=?',
        old,
        id,
    );
    await workouts.saveWorkoutSession(build('before', id, { weightKg: 15, reps: 10 }));
    db.runSync('UPDATE exercise_logs SET exerciseId=?', old);
    db.runSync("DELETE FROM app_meta WHERE key='catalog'");
    await login('legacy');
    await login('legacy');
    const rows = await workouts.getWorkoutHistory();
    assert.equal(rows[0].logs[0].exerciseId, id);
    assert.equal(rows[0].logs[0].sets[0].weightKg, 15);
    assert.equal(db.getAllSync('PRAGMA foreign_key_check').length, 0);
});
test('cardio target survives remote plan, deleted template and archived session', async () => {
    await login('target');
    const id = ex('Running').id;
    const plan = {
        id: 'server',
        clientId: 'local',
        name: 'Plan',
        primaryMuscleGroups: [],
        createdAt: now,
        updatedAt: now,
        exercises: [
            {
                id: randomUUID(),
                exerciseId: id,
                sortOrder: 0,
                targetSets: 1,
                targetRepsMin: 1,
                targetDurationSec: 720,
                targetDistanceM: 2000,
            },
        ],
    };
    await plans.upsertTemplatesFromBackend([plan]);
    const saved = await plans.getTemplateById('local');
    const session = build('training', id, values[13]);
    session.logs[0].target = saved.exercises[0];
    await workouts.saveWorkoutSession(session);
    await plans.deleteTemplate('local');
    const log = (await workouts.getWorkoutHistory())[0].logs[0];
    const { targetSummary } = require('../src/utils/setEntry.ts');
    assert.match(targetSummary(log, 'KG'), /12:00.*2000 m/);
    assert.equal(log.target.targetDurationSec, 720);
    assert.equal(log.target.targetDistanceM, 2000);
});
test('100 lb stays 100 lb and records fall back to the next actual set', () => {
    const id = ex('Barbell Bench Press').id;
    const parsed = parseMeasuredSet({ weight: '100', reps: '1' }, ex('Barbell Bench Press'), false, 'LBS');
    assert.equal(parsed.weightKg, 45.35924);
    assert.equal(displayLoad(parsed.weightKg, 'LBS'), '100');
    const first = build('first', id, parsed),
        second = build('second', id, { weightKg: 30, reps: 1 });
    const best = (sessions) => personalBests(sessions).find((r) => r.category === 'Tahmini 1 TM');
    assert.equal(best([first, second]).score, 45.35924);
    assert.equal(best([second]).sessionId, 'second');
});

const { resolveConflict, listConflicts } = require('../src/services/storage/conflicts.ts');
const { planProgress, muscleDistribution } = require('../src/services/analytics/computeAnalytics.ts');
const { computeInsights } = require('../src/services/analytics/computeInsights.ts');
const samplePlan = () => ({
    id: randomUUID(),
    clientId: randomUUID(),
    revision: 0,
    name: 'Başlangıç',
    primaryMuscleGroups: [],
    createdAt: now,
    updatedAt: now,
    exercises: [
        {
            id: randomUUID(),
            exerciseId: ex('Goblet Squat').id,
            sortOrder: 0,
            targetSets: 3,
            targetRepsMin: 8,
            targetRepsMax: 8,
        },
    ],
});
test('stale plan update preserves both copies and changing accounts invalidates the resolution', async () => {
    const db = await login('plan-conflict');
    const a = samplePlan();
    await plans.upsertTemplatesFromBackend([a]);
    const saved = await plans.getTemplateById(a.clientId);
    await plans.updateTemplate({ ...saved, name: 'Bu cihaz' });
    const b = { ...a, revision: 1, name: 'Diğer cihaz' };
    let put;
    global.fetch = async (url, request) => {
        if (request.method === 'PUT') {
            put = JSON.parse(request.body);
            return new Response('', { status: 409 });
        }
        return url.endsWith('/templates') ? http([b]) : emptyEndpoint(url);
    };
    await syncNow();
    assert.equal(put.baseRevision, 0);
    assert.equal(useSync.getState().failed, true);
    const [row] = listConflicts();
    assert.equal(JSON.parse(row.remote).revision, 1);
    await login('different-owner');
    assert.throws(() => resolveConflict(row, 'local'), /Oturum/);
    await login('plan-conflict');
    resolveConflict(row, 'copy');
    assert.throws(() => resolveConflict(row, 'remote'), /değişti/);
    const both = await plans.getAllTemplates();
    assert.equal(both.length, 2);
    assert.equal((await plans.getTemplateById(a.clientId)).name, 'Diğer cihaz');
    const copy = both.find((t) => t.id !== a.clientId);
    assert.match(copy.name, /Bu cihaz/);
    assert.notEqual(copy.exercises[0].id, a.exercises[0].id);
    assert.equal(db.getFirstSync('SELECT operation FROM pending').operation, 'create');
});
test('stale editor cannot overwrite a refresh, remote delete preserves pending rename for review', async () => {
    await login('deleted-plan');
    const a = samplePlan();
    await plans.upsertTemplatesFromBackend([a]);
    const saved = await plans.getTemplateById(a.clientId);
    await plans.upsertTemplatesFromBackend([
        { ...a, revision: 1, updatedAt: new Date(Date.now() + 5000).toISOString() },
    ]);
    await assert.rejects(plans.updateTemplate({ ...saved, name: 'Eski' }), /değişti/);
    await plans.updateTemplate({ ...(await plans.getTemplateById(a.clientId)), name: 'Yeni' });
    global.fetch = async (url, request) =>
        request.method === 'PUT'
            ? new Response('', { status: 410 })
            : url.endsWith('/deletions')
              ? Response.json([{ clientId: a.clientId, remoteId: a.id, kind: 'template' }])
              : emptyEndpoint(url);
    await syncNow();
    assert.equal(useSync.getState().failed, true);
    assert.equal((await plans.getTemplateById(a.clientId)).name, 'Yeni');
    const [row] = listConflicts();
    assert.equal(row.remote, 'null');
    resolveConflict(row, 'copy');
    assert.equal((await plans.getAllTemplates()).length, 1);
    assert.equal(await plans.getTemplateById(a.clientId), null);
});
test('same-day weight conflict rebases on explicit choice, retries with one operation id', async () => {
    const db = await login('weight-conflict');
    const date = '2026-03-29';
    const a = { date, id: randomUUID(), updatedAt: now, revision: 3, weightKg: 60, zone: 'Europe/Berlin' };
    await weights.upsertWeightLogsFromBackend([a]);
    await weights.logWeight(62, date);
    const b = { ...a, weightKg: 61, revision: 4, updatedAt: '2020-01-01T00:00:00Z' };
    const sent = [];
    global.fetch = async (url, req) => {
        if (req.method === 'POST') {
            const v = JSON.parse(req.body);
            sent.push(v);
            if (sent.length === 1) return new Response('', { status: 409 });
            if (sent.length === 2) throw Error('offline');
            return http({ ...b, revision: 5, weightKg: v.weightKg });
        }
        return url.endsWith('/body-weight') ? http([b]) : emptyEndpoint(url);
    };
    await syncNow();
    resolveConflict(listConflicts()[0], 'local');
    await syncNow();
    await syncNow();
    assert.deepEqual(
        sent.map((r) => r.baseRevision),
        [3, 4, 4],
    );
    assert.notEqual(sent[0].operationId, sent[1].operationId);
    assert.equal(sent[1].operationId, sent[2].operationId);
    assert.equal(db.getFirstSync('SELECT count(*) n FROM pending').n, 0);
    assert.equal((await weights.getWeightHistory())[0].weightKg, 62);
    assert.equal(listConflicts().length, 0);
});
test('local week handles DST, heat-up only excluded, targeted history query and skipped snapshots', async () => {
    await login('weeks');
    const old = process.env.TZ;
    process.env.TZ = 'Europe/Berlin';
    try {
        assert.equal(weights.toDateString(new Date('2026-03-29T22:15:00Z')), '2026-03-30');
        const a = build('dst-a');
        a.startTime = '2026-03-29T21:59:59Z';
        a.skipped = [{ ...samplePlan().exercises[0], skipReason: 'Süre' }];
        const b = { ...build('dst-b', ex('Running').id, values[13]), startTime: '2026-03-29T22:00:00Z' };
        const c = { ...build('warm'), startTime: a.startTime };
        c.logs[0].sets[0].setType = 'WARMUP';
        for (const s of [a, b, c]) await workouts.saveWorkoutSession(s);
        assert.equal(await workouts.getWorkoutCount(), 2);
        for (const s of [a, b]) assert.equal(await workouts.getWeeklyWorkoutCount(new Date(s.startTime)), 1);
        const recent = await workouts.getRecentExerciseHistory(a.logs[0].exerciseId);
        assert.deepEqual(
            recent.map((s) => s.id),
            [a.id],
        );
        assert.equal(recent[0].skipped[0].skipReason, 'Süre');
        assert.deepEqual(planProgress(recent), { planned: 6, done: 1, skipped: 1 });
        assert.equal((await workouts.getExerciseTotals()).length, 1);
    } finally {
        if (old === undefined) delete process.env.TZ;
        else process.env.TZ = old;
    }
});
test('full body is separate, secondary muscles have no artificial volume', () => {
    const map = new Map([['x', { primaryMuscleGroup: 'FULL_BODY', secondaryMuscles: ['ABS'] }]]);
    for (const mode of ['sets', 'volume']) {
        const row = { exerciseId: 'x', volume: 14.7, sets: 3 };
        const { points, secondary } = muscleDistribution([row], map, mode);
        assert.deepEqual(secondary, ['ABS']);
        assert.deepEqual(
            points.filter((p) => p.value).map((p) => [p.group, p.value]),
            [['FULL_BODY', row[mode]]],
        );
    }
});
test('advice traces sources and isolates goals, missing effort, load modes and local calendar context', () => {
    const id = ex('Dumbbell Bench Press').id;
    const history = Array.from({ length: 5 }, (_, i) =>
        build(String(i), id, {
            weightKg: 20,
            reps: 10,
            rpe: 8,
            metric: { kind: 'strength', loadMode: 'perHand' },
        }),
    );
    history[1].logs[0].target.targetSets = 2;
    history[2].logs[0].sets[0].metric.loadMode = 'single';
    const before = JSON.stringify(history);
    const a = recentAdvice(history, id, 8, 'LBS');
    assert.deepEqual(
        a.sources.map((c) => c.sessionId),
        ['0', '3', '4'],
    );
    assert.match(a.rationale, /lb/);
    assert.match(a.simulation, /aştı/);
    assert.equal(JSON.stringify(history), before);
    history[3].logs[0].sets[0].rpe = undefined;
    assert.match(recentAdvice(history, id, 8, 'KG').rationale, /eksik/);
    const old = { ...history[0], startTime: '2018-01-01T00:00:00Z' };
    const insights = computeInsights([old, ...history], new Map([[id, ex('Dumbbell Bench Press')]]), 8, 'KG');
    assert.match(insights.at(-1).message, /1 farklı günde 5 seans/);
});

test('short plan never mutates the saved routine or cuts a locked block', () => {
    const { shorten } = require('../src/utils/shortPlan.ts');
    const entries = Array.from({ length: 5 }, (_, i) => ({
        id: String(i),
        targetSets: 4,
        targetRepsMin: 10,
        restTargetSeconds: 105,
    }));
    const baseline = JSON.stringify(entries);
    const preview = shorten(entries, ['4'], 25);
    assert.equal(preview.before, 45);
    assert.ok(preview.fits && preview.after <= 25 && preview.removed > 0);
    assert.equal(preview.items.find((e) => e.id === '4').targetSets, 4);
    assert.equal(
        shorten(
            entries,
            entries.map((e) => e.id),
            25,
        ).fits,
        false,
    );
    assert.equal(JSON.stringify(entries), baseline);
});
test('record scan is paged, cancellable and separates assisted loads', async () => {
    const { scanRecords } = require('../src/services/analytics/records.ts');
    const sets = Array.from({ length: 215 }, (_, i) =>
        build(String(i), ex('Pull Up').id, {
            metric: { kind: 'assisted', assistanceKg: i === 210 ? 10 : 20 },
            weightKg: 0,
            reps: i === 210 ? 6 : 5,
        }),
    );
    const calls = [];
    const load = async (limit, offset) => {
        calls.push(offset);
        return sets.slice(offset, offset + limit);
    };
    const records = await scanRecords(load);
    assert.equal(records.length, 2);
    assert.deepEqual(calls, [0, 100, 200]);
    assert.deepEqual(await scanRecords(load, () => false), []);
});

test('station and missing distance keep time comparisons separate on device and after transfer', async () => {
    await login('stations');
    const id = ex('Running').id;
    const data = Array.from({ length: 5 }, (_, i) =>
        build('station' + i, id, { metric: { kind: 'cardio', durationSec: 300 + i }, weightKg: 0, reps: 0 }),
    );
    for (const [i, s] of data.entries()) {
        s.logs[0].station = i < 3 ? 'Park' : 'Salon';
        await workouts.saveWorkoutSession(s);
    }
    const results = await workouts.getRecentExerciseHistory(id, 24, 'Park');
    assert.equal(results.length, 3);
    const recommendation = recentAdvice(data, id, 8, 'KG', undefined, 'Park');
    assert.match(recommendation.rationale, /tempo hesaplanmadı/);
    assert.ok(recommendation.sources.every((s) => !s.summary.includes('/km')));
    assert.equal(personalBests(data).length, 2);
    const { postWorkout } = require('../src/services/api/workoutApi.ts');
    let posted;
    global.fetch = async (url, req) => {
        posted = JSON.parse(req.body);
        return http({ id: 'server' });
    };
    await postWorkout(results[0]);
    assert.equal(posted.logs[0].station, 'Park');
});

test('decision checks all working sets in two comparable sessions and explains missing effort', () => {
    const target = { ...samplePlan().exercises[0], targetSets: 2 };
    const sessions = [build('older', target.exerciseId), build('recent', target.exerciseId)];
    for (const session of sessions) {
        const log = session.logs[0];
        log.target = target;
        const first = {
            ...log.sets[0],
            reps: 8,
            weightKg: 10,
            rpe: 8,
            metric: { kind: 'strength', loadMode: 'single' },
        };
        log.sets = [first, { ...first, id: randomUUID(), setNumber: 2 }];
    }
    const advice = () => recentAdvice(sessions, target.exerciseId, 8, 'KG', target);
    assert.match(advice().rationale, /üst tekrar/);
    assert.match(advice().simulation, /dışında/);
    sessions[0].logs[0].sets[1].rpe = undefined;
    assert.match(advice().rationale, /eksik RPE/);
    assert.equal(sessions[1].logs[0].sets[0].weightKg, 10);
});
