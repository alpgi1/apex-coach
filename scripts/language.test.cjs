// Exercise the same TypeScript modules as the app without loading a native storage bridge.
const { test, afterEach } = require('node:test');
const assert = require('node:assert/strict');
require('./catalog-fixture.cjs');
const { applyLanguage, getLanguage, resolveLanguage, subscribeLanguage, countLabel, msg } =
    require('../src/i18n/language.ts');
const { english } = require('../src/i18n/english.ts');
const { catalogText, emptyReason } = require('../src/constants/catalogText.ts');
const { englishGuides, englishGuideFor } = require('../src/i18n/englishGuides.ts');
const { catalogGuides, contentVersion } = require('../src/services/storage/instructionsMigration.ts');
const { displayLoad, parseSetEntry, measurementSummary } = require('../src/utils/setEntry.ts');
const { FEATURED_PLANS } = require('../src/data/featuredPlans.ts');

afterEach(() => applyLanguage('tr'));

test('explicit language takes priority over device language and unsupported preferences are ignored', () => {
    assert.equal(resolveLanguage('en', 'tr-TR'), 'en');
    assert.equal(resolveLanguage('tr', 'en-US'), 'tr');
    assert.equal(resolveLanguage('invalid', 'tr_TR'), 'tr');
    assert.equal(resolveLanguage(null, 'tr'), 'tr');
    assert.equal(resolveLanguage(null, 'de-DE'), 'en');
});

test('switching in place updates the catalog, plans and counts while preserving filter keys', () => {
    const changes = [];
    const stop = subscribeLanguage(() => changes.push(getLanguage()));
    const title = catalogText().detail.title;
    const plan = FEATURED_PLANS[0];
    assert.equal(plan.tag, 'Orta seviye');
    applyLanguage('en');
    applyLanguage('en');
    assert.equal(catalogText().detail.title, 'Exercise details');
    assert.equal(plan.tag, 'Intermediate');
    assert.equal(emptyReason('Favoriler'), 'favorites');
    assert.equal(msg('Favoriler'), 'Favorites');
    assert.equal(msg('$0. set', 2), 'Set 2');
    assert.equal(countLabel(1, 'set'), '1 set');
    assert.equal(countLabel(2, 'set'), '2 sets');
    applyLanguage('tr');
    stop();
    assert.equal(countLabel(2, 'set'), '2 set');
    assert.equal(catalogText().detail.title, title);
    assert.equal(plan.tag, 'Orta seviye');
    assert.deepEqual(changes, ['en', 'tr']);
});

test('every translation retains its placeholders, including reordered parameters', () => {
    const tokens = (text) => (text.match(/\$\d+/g) || []).sort();
    for (const [key, value] of Object.entries(english)) {
        assert.ok(value.trim(), key);
        assert.deepEqual(tokens(value), tokens(key), key);
    }
});

test('localized decimal output never changes the meaning of a saved set', () => {
    const set = { weightKg: 25, reps: 10, metric: { loadMode: 'perHand' } };
    const entry = parseSetEntry('12,5', '10', true, false);
    assert.equal(displayLoad(12.5), '12,5');
    assert.equal(measurementSummary(set), '12,5 kg/el · 10 tekrar');
    applyLanguage('en');
    assert.equal(displayLoad(12.5), '12.5');
    assert.equal(measurementSummary(set), '12.5 kg/hand · 10 reps');
    assert.deepEqual(parseSetEntry('12.5', '10', true, false), entry);
    assert.deepEqual(parseSetEntry('12,5', '10', true, false), entry);
});

test('English drafts cover exactly the source catalog identities, never user-defined variants', () => {
    assert.equal(contentVersion, 2, 'Verify English guides when the source version changes');
    assert.deepEqual(Object.keys(englishGuides).sort(), Object.keys(catalogGuides).sort());
    for (const [id, { name, text }] of Object.entries(catalogGuides)) {
        const guide = englishGuideFor({ id, name });
        assert.ok(guide && guide !== text, name);
        assert.equal(englishGuideFor({ id, name, isCustom: true }), undefined);
        assert.equal(englishGuideFor({ id, name: name + ' II' }), undefined);
    }
});

test('a stored choice survives reinitialization and a failed write keeps the previous language', async () => {
    const id = require.resolve('@react-native-async-storage/async-storage');
    const previous = require.cache[id];
    const stored = new Map();
    const storage = {
        getItem: async key => stored.get(key) ?? null,
        setItem: async (key, value) => stored.set(key, value),
    };
    require.cache[id] = { id, loaded: true, exports: storage };
    try {
        const { loadLanguage, saveLanguage } = require('../src/i18n/useLanguage.ts');
        for (const choice of ['en', 'tr']) {
            await saveLanguage(choice);
            applyLanguage(choice === 'en' ? 'tr' : 'en');
            await loadLanguage();
            assert.equal(getLanguage(), choice);
        }
        storage.setItem = async () => { throw Error('Storage full'); };
        await assert.rejects(saveLanguage('en'), /Storage full/);
        assert.equal(getLanguage(), 'tr');
    } finally {
        if (previous) require.cache[id] = previous;
        else delete require.cache[id];
    }
});
