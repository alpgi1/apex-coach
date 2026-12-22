const { test } = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { storage } = require('./catalog-fixture.cjs');
const catalog = require('../src/services/api/exerciseApi.ts');
const { guideFor, catalogGuides } = require('../src/services/storage/instructionsMigration.ts');
const { DEFAULT_EXERCISES: seed, canonicalId } = require('../src/services/storage/defaultExercises.ts');
const { kindOf, canUsePair } = require('../src/utils/setEntry.ts');
const { mapping } = require('../src/services/storage/outbox.ts');
const exercises = require('../src/services/storage/exerciseStorage.ts');
const { seedExercises, getExerciseById, saveCustomExercise, searchExercises } = exercises;
const example = seed.find((e) => e.name === 'Dumbbell Bench Press');
const now = new Date().toISOString();
const custom = () => ({
    ...example,
    id: randomUUID(),
    loadPattern: 'standard',
    isCustom: true,
    createdAt: now,
    updatedAt: now,
    instructions: 'Kişisel not',
});
async function login(account) {
    storage.selectDatabase(account);
    await seedExercises();
    return storage.default;
}

test('all 190 guides bound by exact identity, Turkish aliases, explicit metrics and safe reporting', async () => {
    const db = await login('catalog');
    assert.equal(seed.length, 190);
    assert.equal(new Set(seed.map((e) => e.id)).size, 190);
    assert.equal(Object.keys(catalogGuides).length, 190);
    assert.equal(new Set(seed.map((e) => guideFor(e).text)).size, 190);
    for (const item of seed) {
        const stored = await getExerciseById(item.id);
        assert.ok(item.measurement && item.loadPattern, item.name);
        assert.ok(guideFor(item).title && stored.instructions, item.name);
        assert.equal(guideFor({ ...item, isCustom: true }), undefined);
        assert.equal(guideFor({ ...item, name: item.name + '+' }), undefined);
        assert.equal(kindOf(stored), item.measurement);
    }
    assert.equal(canonicalId('__proto__'), '__proto__');
    assert.equal((await searchExercises({ name: 'BİSİKLET' }))[0].name, 'Cycling');
    assert.equal((await searchExercises({ name: 'row tek kol' }))[0].name, 'One Arm Dumbbell Row');
    catalog.flagContent(example.id, 'guide');
    assert.ok(catalog.isFlagged(example.id));
    const feedback = JSON.parse(db.getFirstSync("SELECT payload FROM pending WHERE kind='exercise'").payload);
    assert.deepEqual(Object.keys(feedback).sort(), ['id', 'reason', 'version']);
    await login('otherAccount');
    assert.equal(catalog.isFlagged(example.id), false);
});

test('archive is explicit, survives bundled refresh and retains favorites and existing ids', async () => {
    const db = await login('archived');
    await exercises.toggleFavorite(example.id);
    catalog.applyCatalog([{ ...example, archived: true }]);
    catalog.applyCatalog(seed, true);
    assert.equal((await searchExercises({})).length, 189);
    assert.equal((await searchExercises({ archived: true }))[0].id, example.id);
    assert.ok((await getExerciseById(example.id)).favorite);
    const audit = db.getFirstSync("SELECT value FROM app_meta WHERE key LIKE 'catalog-orphans-%'");
    assert.deepEqual(JSON.parse(audit.value), { exercise_logs: 0, template_exercises: 0, personal_records: 0 });
    catalog.applyCatalog([{ ...example, archived: false }]);
    assert.equal((await searchExercises({})).length, 190);
    assert.deepEqual(db.getAllSync('PRAGMA foreign_key_check'), []);
});

test('same-name custom movements have independent profiles, archive flags and account ownership', async () => {
    const db = await login('editor');
    const a = custom(),
        b = custom();
    await saveCustomExercise(a);
    await saveCustomExercise(b);
    assert.equal((await searchExercises({ name: example.name })).length, 3);
    assert.equal(canUsePair(await getExerciseById(a.id)), false);
    assert.equal(canUsePair(await getExerciseById(example.id)), true);
    const current = await getExerciseById(a.id);
    await saveCustomExercise({ ...current, archived: true, loadPattern: 'paired' }, current);
    assert.equal((await getExerciseById(a.id)).loadPattern, 'standard');
    assert.equal((await searchExercises({ archived: true }))[0].id, a.id);
    assert.equal((await getExerciseById(b.id)).archived, false);
    assert.equal(db.getFirstSync("SELECT COUNT(*) n FROM pending WHERE kind='exercise'").n, 3);
    await assert.rejects(saveCustomExercise(example));
    await login('other_editor');
    assert.equal(await getExerciseById(a.id), null);
    await login('editor');
    assert.equal((await getExerciseById(a.id)).instructions, a.instructions);
});

test('pending exercise wins until conflict is resolved, stale archive ignored', async () => {
    const db = await login('conflicting');
    const item = custom();
    catalog.applyCatalog([{ ...item, revision: 1 }]);
    await saveCustomExercise({ ...item, name: 'Yerel' }, item);
    const remote = { ...item, name: 'Sunucu', revision: 2, archived: true };
    catalog.applyCatalog([remote]);
    assert.equal((await getExerciseById(item.id)).name, 'Yerel');
    db.runSync("UPDATE pending SET failure='conflict' WHERE kind='exercise'");
    catalog.applyCatalog([remote]);
    const conflict = db.getFirstSync("SELECT * FROM conflicts WHERE kind='exercise'");
    assert.equal(JSON.parse(conflict.payload).name, 'Yerel');
    assert.equal(JSON.parse(conflict.remote).archived, true);
    const { listConflicts, resolveConflict } = require('../src/services/storage/conflicts.ts');
    const row = listConflicts()[0];
    resolveConflict(row, 'remote');
    assert.throws(() => resolveConflict(row, 'local'));
    assert.equal(listConflicts().length, 0);
    catalog.applyCatalog([{ ...item, revision: 1, archived: false }]);
    assert.equal(mapping('exercise', item.id).modified, 'v2');
    assert.equal((await getExerciseById(item.id)).archived, true);
});

test('hook ignores stale results on rapid searches and reopen, then retries read failures', async () => {
    const React = require('react');
    const { act, create } = require('react-test-renderer');
    const { useCatalog } = require('../src/hooks/useCatalog.ts');
    global.IS_REACT_ACT_ENVIRONMENT = true;
    const pending = [];
    const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
    const previous = exercises.searchExercises;
    exercises.searchExercises = ({ name }) =>
        new Promise((resolve, reject) => pending.push({ name, resolve, reject }));
    let current, renderer;
    function Probe({ visible }) {
        current = useCatalog(visible);
        return null;
    }
    const probe = (visible) => React.createElement(Probe, { visible });
    try {
        await act(async () => {
            renderer = create(probe(true));
        });
        await act(async () => {
            await wait(10);
        });
        await act(async () => {
            current.setQuery('tek');
        });
        await act(async () => {
            await wait(160);
        });
        await act(async () => {
            current.setQuery('koşu');
        });
        await act(async () => {
            await wait(160);
        });
        assert.deepEqual(
            pending.map((p) => p.name),
            ['', 'tek', 'koşu'],
        );
        await act(async () => {
            pending[2].resolve([{ name: 'Running' }]);
        });
        await act(async () => {
            pending[1].resolve([{ name: 'Stale' }]);
        });
        assert.equal(current.exercises[0].name, 'Running');
        await act(async () => {
            renderer.update(probe(false));
        });
        await act(async () => {
            renderer.update(probe(true));
        });
        await act(async () => {
            await wait(10);
            pending[0].resolve([{ name: 'Old modal' }]);
        });
        assert.equal(current.query, '');
        assert.equal(current.exercises.length, 0);
        await act(async () => {
            pending[3].reject(Error('fixture'));
        });
        assert.equal(current.failed, true);
        await act(async () => {
            current.retry();
        });
        await act(async () => {
            await wait(10);
            pending[4].resolve([{ name: 'Fresh' }]);
        });
        assert.equal(current.failed, false);
        assert.equal(current.exercises[0].name, 'Fresh');
    } finally {
        if (renderer) await act(async () => renderer.unmount());
        exercises.searchExercises = previous;
        delete global.IS_REACT_ACT_ENVIRONMENT;
    }
});

test('stale editor, archive and account switch cannot overwrite or resurrect a pulled change', async () => {
    const db = await login('delayed_editor');
    const a = custom();
    catalog.applyCatalog([{ ...a, revision: 1 }]);
    const snapshot = await getExerciseById(a.id);
    catalog.applyCatalog([{ ...a, archived: true, instructions: 'Yeni not', revision: 2 }]);
    await assert.rejects(
        saveCustomExercise({ ...snapshot, name: 'Eski' }, snapshot),
        exercises.StaleExerciseError,
    );
    await assert.rejects(
        saveCustomExercise({ ...snapshot, archived: true }, snapshot),
        exercises.StaleExerciseError,
    );
    assert.equal((await getExerciseById(a.id)).instructions, 'Yeni not');
    assert.equal((await getExerciseById(a.id)).archived, true);
    assert.equal(db.getFirstSync('SELECT COUNT(*) n FROM pending').n, 0);
    await login('separate_editor');
    await assert.rejects(saveCustomExercise(snapshot, snapshot), exercises.StaleExerciseError);
    assert.equal(await getExerciseById(a.id), null);
});
test('featured plans save all sessions and outbox records atomically, reject late confirmation', async () => {
    const { saveFeaturedPlan } = require('../src/services/storage/featuredPlanStorage.ts');
    const { FEATURED_PLANS } = require('../src/data/featuredPlans.ts');
    const db = await login('plans');
    const count = (table) => db.getFirstSync('SELECT count(*) n FROM ' + table).n;
    const save = () => saveFeaturedPlan(FEATURED_PLANS[0].id, 'plans', db);
    db.execSync(
        "CREATE TRIGGER fail_second BEFORE INSERT ON pending WHEN (SELECT count(*) FROM pending)=1 BEGIN SELECT RAISE(ABORT,'fixture'); END;",
    );
    assert.throws(save);
    assert.equal(count('workout_templates'), 0);
    assert.equal(count('pending'), 0);
    db.execSync('DROP TRIGGER fail_second');
    for (const plan of FEATURED_PLANS) saveFeaturedPlan(plan.id, 'plans', db);
    const length = FEATURED_PLANS.flatMap((p) => p.sessions).length;
    assert.equal(count('workout_templates'), length);
    assert.equal(count('pending'), length);
    assert.deepEqual(db.getAllSync('PRAGMA foreign_key_check'), []);
    db.runSync(
        'UPDATE exercises SET archived=1 WHERE id=?',
        FEATURED_PLANS[0].sessions[2].exercises[0].exerciseId,
    );
    assert.throws(save);
    assert.equal(count('pending'), length);
    await login('separate_plans');
    assert.throws(save);
    assert.equal(storage.default.getFirstSync('SELECT count(*) n FROM pending').n, 0);
});
