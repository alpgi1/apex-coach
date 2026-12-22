// Node 24. In-memory SQLite, fake auth SDK, filesystem and keychain.
const { DatabaseSync } = require('node:sqlite');
const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');
const ts = require('typescript');
const Module = require('node:module');

const files = new Map(),
    secure = new Map(),
    prefs = new Map(),
    removed = [];
let diskFull = false,
    writeFailure = false,
    eraseFailure = false;
function openDatabaseSync(file) {
    if (!files.has(file)) files.set(file, new DatabaseSync(':memory:'));
    const db = files.get(file);
    const write = () => {
        if (diskFull) throw new Error('SQLITE_FULL');
    };
    return {
        execSync(sql) {
            write();
            db.exec(sql);
        },
        runSync(sql, ...args) {
            write();
            return db.prepare(sql).run(...args);
        },
        getFirstSync: (sql, ...args) => db.prepare(sql).get(...args),
        getAllSync: (sql, ...args) => db.prepare(sql).all(...args),
        withTransactionSync(task) {
            db.exec('BEGIN');
            try {
                task();
                db.exec('COMMIT');
            } catch (error) {
                db.exec('ROLLBACK');
                throw error;
            }
        },
    };
}
const session = (id, token = 'fixture') => ({ user: { id }, access_token: token });
let change;
const sdk = {
    getSession: async () => ({ data: { session: session('a') } }),
    onAuthStateChange(listener) {
        change = listener;
        return {
            data: {
                subscription: {
                    unsubscribe() {
                        change = undefined;
                    },
                },
            },
        };
    },
};
const storageMap = {
    getAllKeys: async () => [...prefs.keys()],
    setItem: async (k, v) => prefs.set(k, v),
    getItem: async (k) => prefs.get(k) ?? null,
    removeItem: async (k) => prefs.delete(k),
};
const fakeKeys = {
    setItemAsync: async (k, v) => {
        if (writeFailure) throw new Error('locked');
        secure.set(k, v);
    },
    getItemAsync: async (k) => secure.get(k) ?? null,
    deleteItemAsync: async (k) => {
        if (eraseFailure) throw new Error('locked');
        secure.delete(k);
    },
};
const fakeFs = {
    documentDirectory: 'file:///sandbox/',
    makeDirectoryAsync: async () => {},
    copyAsync: async () => {},
    deleteAsync: async (path) => removed.push(path),
};
process.env.EXPO_PUBLIC_API_BASE_URL = 'https://example.invalid';
const originalLoad = Module._load;
Module._load = function (id, ...args) {
    if (id === 'expo-crypto') return { randomUUID: require('node:crypto').randomUUID };
    if (id === 'react-native')
        return {
            Modal: 'Modal',
            Pressable: 'Pressable',
            Text: 'Text',
            TextInput: 'TextInput',
            ScrollView: 'ScrollView',
            Switch: 'Switch',
            View: 'View',
            FlatList: 'FlatList',
            StyleSheet: { create: (styles) => styles },
            Platform: { OS: 'ios' },
            Keyboard: { dismiss() {}, addListener: () => ({ remove() {} }) },
        };
    if (id === 'react-native-safe-area-context') return { SafeAreaView: 'SafeAreaView' };
    if (id === 'react-native-markdown-display') return 'Markdown';
    if (id === '@expo/vector-icons') return { Ionicons: 'Ionicons' };
    if (id === 'expo-sqlite') return { openDatabaseSync };
    if (id === 'expo-secure-store') return fakeKeys;
    if (id === 'expo-file-system/legacy') return fakeFs;
    if (id === '@react-native-async-storage/async-storage') return storageMap;
    if (id === '../lib/supabase') return { getSupabase: () => ({ auth: sdk }) };
    return originalLoad.call(this, id, ...args);
};
require.extensions['.tsx'] = require.extensions['.ts'] = (m, path) => {
    const { outputText } = ts.transpileModule(fs.readFileSync(path, 'utf8'), {
        compilerOptions: {
            jsx: ts.JsxEmit.ReactJSX,
            target: ts.ScriptTarget.ES2022,
            module: ts.ModuleKind.CommonJS,
            esModuleInterop: true,
        },
    });
    m._compile(outputText, path);
};
const local = require('../src/services/storage/database.ts');
const vault = require('../src/services/storage/deviceVault.ts');
const { useAuthStore } = require('../src/store/authStore.ts');
const { restoreProfile, useUserStore } = require('../src/store/userStore.ts');
const { apiRequest } = require('../src/services/api/client.ts');
const { deleteAccount } = require('../src/services/api/userApi.ts');
const auth = () => useAuthStore.getState();

test('No signed-in or signed-out account can claim unowned legacy rows', () => {
    const old = openDatabaseSync('apex_coach.db');
    old.execSync("CREATE TABLE old_notes(value TEXT); INSERT INTO old_notes VALUES ('private');");
    assert.throws(() => local.selectDatabase('unclaimed', true));
    assert.throws(() => local.selectDatabase('../a'));
    assert.equal(local.selectDatabase('a', true), false);
    assert.equal(old.getFirstSync("SELECT 1 FROM sqlite_master WHERE name='account_owner'"), undefined);
    assert.equal(local.default.getFirstSync("SELECT 1 FROM sqlite_master WHERE name='old_notes'"), undefined);
    old.execSync(
        "CREATE TABLE account_owner(slot INTEGER PRIMARY KEY,id TEXT); INSERT INTO account_owner VALUES(1,'b');",
    );
    assert.equal(local.selectDatabase('a', true), false);
    assert.equal(local.selectDatabase('b', true), true);
    assert.equal(local.default.getFirstSync('SELECT value FROM old_notes').value, 'private');
});
test('Disk full, damaged file and wrong ownership surface errors and preserve original rows', () => {
    local.selectDatabase('a');
    local.default.execSync("INSERT INTO app_meta VALUES('profile','secret')");
    diskFull = true;
    assert.throws(() => local.selectDatabase('a'), /SQLITE_FULL/);
    assert.equal(local.owner, '');
    diskFull = false;
    local.selectDatabase('a');
    assert.equal(local.default.getFirstSync('SELECT value FROM app_meta').value, 'secret');
    local.default.execSync("UPDATE account_owner SET id='wrong'");
    assert.throws(() => local.selectDatabase('a'), /eşleşmedi/);
    assert.equal(local.default, undefined);
    const dir = fs.mkdtempSync(require('node:os').tmpdir() + '/apex-test-');
    const path = dir + '/broken.db';
    const original = Buffer.alloc(4096, 42);
    fs.writeFileSync(path, original);
    const bad = new DatabaseSync(path);
    try {
        files.set('apex_bad.db', bad);
        assert.throws(() => local.selectDatabase('bad'), /not a database|malformed|denetimi/);
        assert.deepEqual(fs.readFileSync(path), original);
    } finally {
        bad.close();
        fs.unlinkSync(path);
        fs.rmdirSync(dir);
    }
});
test('Purge clears chats, drafts, profile, conflicts only for selected account', () => {
    for (const account of ['one', 'two']) {
        local.selectDatabase(account);
        local.default.execSync(
            "INSERT INTO chat_conversations VALUES('c','title','now','now'); INSERT INTO chat_messages VALUES('m','c','user','text','now'); INSERT INTO app_meta VALUES('profile','{}'); INSERT INTO conflicts VALUES('plan','p','local','remote'); INSERT INTO active_draft VALUES(1,'{}')",
        );
    }
    local.clearAllData();
    for (const account of ['one', 'two']) {
        local.selectDatabase(account);
        for (const table of ['chat_conversations', 'chat_messages', 'app_meta', 'active_draft', 'conflicts']) {
            assert.equal(
                local.default.getFirstSync('SELECT COUNT(*) AS n FROM ' + table).n,
                account === 'one' ? 1 : 0,
            );
        }
    }
});
test('Profile restore never replaces actions with data', () => {
    assert.throws(() => restoreProfile('{'));
    restoreProfile(
        JSON.stringify({ name: 'A', targetRIR: 10, reset: null, profilePhoto: 'https://example.invalid' }),
    );
    assert.equal(useUserStore.getState().name, 'A');
    assert.equal(useUserStore.getState().targetRIR, 2);
    assert.equal(useUserStore.getState().profilePhoto, null);
    useUserStore.getState().reset();
    assert.equal(useUserStore.getState().name, '');
});
test('SecureStore write and delete failures are retryable, no secret in registry', async () => {
    writeFailure = true;
    await assert.rejects(vault.saveDeviceKey('one', 'id1', 'secret-value'));
    assert.equal(await vault.readDeviceKey('one', 'id1'), null);
    writeFailure = false;
    await vault.saveDeviceKey('one', 'id1', 'secret-value');
    await vault.saveDeviceKey('two', 'id2', 'other');
    assert.equal(await vault.readDeviceKey('two', 'id1'), null);
    assert.ok(!JSON.stringify([...prefs]).includes('secret-value'));
    eraseFailure = true;
    await assert.rejects(vault.removeDeviceKey('one', 'id1'));
    eraseFailure = false;
    await vault.reconcileDeviceKeys('one', [{ id: 'id1', isActive: false }]);
    assert.equal(await vault.readDeviceKey('one', 'id1'), null);
    secure.set('apex_api_key_legacy', 'old');
    await vault.reconcileDeviceKeys('one', [{ id: 'legacy', isActive: true }]);
    await Promise.all([vault.saveDeviceKey('one', 'id3', 'stale'), vault.purgeDeviceData('one')]);
    assert.deepEqual([...secure.values()], ['other']);
    assert.deepEqual(removed, ['file:///sandbox/apex-avatar-one/']);
});
test('Auth timeout, retry, token refresh and late account replies', async (t) => {
    const first = sdk.getSession;
    sdk.getSession = () => new Promise(() => {});
    t.mock.timers.enable({ apis: ['setTimeout'] });
    const hung = auth().initialize();
    t.mock.timers.tick(12001);
    await assert.rejects(hung, /yanıt/);
    t.mock.timers.reset();
    sdk.getSession = first;
    await auth().initialize();
    let done;
    global.fetch = () =>
        new Promise((resolve) => {
            done = resolve;
        });
    const one = apiRequest('GET', '/demo');
    change('TOKEN_REFRESHED', session('a', 'next-token'));
    done(Response.json({ message: 'same account' }));
    assert.equal((await one).message, 'same account');
    const two = apiRequest('GET', '/demo');
    change('SIGNED_IN', session('b'));
    done(new Response(null, { status: 423, headers: { 'X-Apex-Account': 'closed' } }));
    await assert.rejects(two, /Oturum değişti/);
    assert.equal(auth().closure, null);
});
test('Account deletion distinguishes complete, retryable, unknown and unrelated locks', async () => {
    await auth().initialize();
    global.fetch = async () => new Response(null, { status: 204 });
    assert.equal(await deleteAccount(), 'DELETED');
    global.fetch = async () => Response.json({ state: 'PENDING' }, { status: 202 });
    assert.equal(await deleteAccount(), 'PENDING');
    for (const status of [200, 202, 423, 500]) {
        global.fetch = async () => new Response(null, { status });
        await assert.rejects(deleteAccount());
        assert.equal(auth().closure, null);
    }
    global.fetch = async () => new Response(null, { status: 423, headers: { 'X-Apex-Account': 'closed' } });
    await assert.rejects(deleteAccount());
    assert.equal(auth().closure, 'PENDING');
    change('TOKEN_REFRESHED', session('a', 'new'));
    assert.equal(auth().closure, 'PENDING');
    change('SIGNED_IN', session('b'));
    assert.equal(auth().closure, null);
});

test('Thirty simulated dropped replies retain the original ID and choice across restarts', async () => {
    await auth().initialize();
    local.selectDatabase('a-chat');
    const storage = require('../src/services/storage/chatStorage.ts');
    const api = require('../src/services/api/aiApi.ts');
    const previous = new Map();
    let conversation = null;
    const training = { digest: 'a'.repeat(64), text: 'private preview', workoutsAnalyzed: 2, partial: false };
    global.fetch = async (url, { body, headers }) => {
        const id = headers['Idempotency-Key'];
        assert.match(id, /^[a-f0-9-]{36}$/);
        const payload = JSON.parse(body);
        assert.ok(payload.conversationHistory.length <= 12);
        assert.ok(payload.conversationHistory.every((m) => m.text.length <= 2000));
        assert.ok(!body.includes('private preview'));
        assert.equal(payload.shareTraining, !!payload.trainingDigest);
        if (!previous.has(id)) {
            previous.set(id, body);
            throw new Error('reply lost');
        }
        assert.equal(previous.get(id), body);
        return Response.json({ data: { message: 'ok' } });
    };
    for (let round = 0; round < 30; round++) {
        const choice = { history: round % 3 !== 0, ...(round % 2 ? { training } : {}) };
        const prompt = storage.beginTurn(conversation, 'prompt ' + round, choice);
        conversation = prompt.conversationId;
        const attempt = async (message) => {
            const entries = await storage.getConversationMessages(conversation);
            const scope = storage.pendingChoice(message.id);
            const history = scope.history
                ? entries.slice(0, -1).map((e) => ({ role: e.role, text: e.content }))
                : [];
            return api.sendChatMessage(message.content, history, scope.training, message.id);
        };
        await assert.rejects(attempt(prompt), /reply lost/);
        local.releaseDatabase();
        local.selectDatabase('a-chat');
        const restored = (await storage.getConversationMessages(conversation)).at(-1);
        const retry = storage.beginTurn(
            conversation,
            prompt.content,
            storage.pendingChoice(restored.id),
            restored,
        );
        assert.equal(prompt.id, retry.id);
        const response = await attempt(retry);
        storage.finishTurn(retry, response.data.message);
        assert.throws(() => storage.finishTurn(retry, 'duplicate'));
    }
    assert.equal(previous.size, 30);
    assert.equal((await storage.getConversationMessages(conversation)).length, 60);
    assert.equal(local.default.getFirstSync('SELECT COUNT(*) n FROM chat_pending').n, 0);
    const pending = storage.beginTurn(conversation, 'another message', { history: true, training });
    await storage.deleteConversation(conversation);
    assert.equal(storage.pendingChoice(pending.id), undefined);
    assert.equal((await storage.getConversationMessages(conversation)).length, 0);
});

test('Actual coach sheet starts with no history or training. Cancel sends no request and saves nothing', async () => {
    local.selectDatabase('ui');
    await auth().initialize();
    change('SIGNED_IN', session('ui'));
    const { create, act } = require('react-test-renderer');
    const { createElement } = require('react');
    const Coach = require('../app/(tabs)/coach.tsx').default;
    const Review = require('../src/components/CoachReview.tsx').default;
    let calls = 0;
    global.fetch = async () => {
        calls++;
        throw new Error('no network allowed');
    };
    global.IS_REACT_ACT_ENVIRONMENT = true;
    let root;
    await act(async () => {
        root = create(createElement(Coach));
    });
    await act(async () => {
        root.root.findByType('TextInput').props.onChangeText('Merhaba');
    });
    await act(async () => {
        root.root.findByProps({ accessibilityLabel: 'Mesajı incele' }).props.onPress();
    });
    assert.equal(root.root.findByType(Review).props.prior, undefined);
    assert.ok(root.root.findAllByType('Text').some((node) => node.props.children === 'Yalnızca mesajı gönder'));
    await act(async () => {
        root.root.findByType(Review).findByType('Modal').props.onRequestClose();
    });
    assert.equal(root.root.findByType('TextInput').props.value, 'Merhaba');
    assert.equal(local.default.getFirstSync('SELECT COUNT(*) n FROM chat_messages').n, 0);
    assert.equal(calls, 0);
    await act(async () => root.unmount());
});

test('Interrupted approved cleanup resumes after sign-out without opening the next account', async () => {
    const { cleanupMarker, resumeClosures } = require('../src/services/storage/accountCleanup.ts');
    for (const id of ['former', 'next']) {
        local.selectDatabase(id);
        local.default.execSync("INSERT INTO app_meta VALUES('profile','private')");
        local.releaseDatabase();
    }
    await vault.saveDeviceKey('former', 'old', 'temporary');
    prefs.set(cleanupMarker('former'), 'PENDING');
    eraseFailure = true;
    assert.equal(await resumeClosures('next', () => false), true);
    assert.ok(prefs.has(cleanupMarker('former')));
    assert.equal(local.owner, '');
    eraseFailure = false;
    assert.equal(await resumeClosures(undefined, () => false), false);
    assert.ok(!prefs.has(cleanupMarker('former')));
    assert.equal(await vault.readDeviceKey('former', 'old'), null);
    local.selectDatabase('former');
    assert.equal(local.default.getFirstSync('SELECT COUNT(*) n FROM app_meta').n, 0);
    local.selectDatabase('next');
    assert.equal(local.default.getFirstSync('SELECT COUNT(*) n FROM app_meta').n, 1);
});
