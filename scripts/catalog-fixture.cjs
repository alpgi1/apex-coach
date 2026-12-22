// Node 24, in-memory account files, no network or native runtime.
const { DatabaseSync } = require('node:sqlite');
const { randomUUID } = require('node:crypto');
const Module = require('node:module');
const { readFileSync } = require('node:fs');
const ts = require('typescript');
const databases = new Map();
function openDatabaseSync(key) {
    if (!databases.has(key)) databases.set(key, new DatabaseSync(':memory:'));
    const db = databases.get(key);
    const adapter = {
        execSync: (sql) => db.exec(sql),
        getFirstSync: (sql, ...values) => db.prepare(sql).get(...values.flat()) ?? null,
        getAllSync: (sql, ...values) => db.prepare(sql).all(...values.flat()),
        runSync: (sql, ...values) => db.prepare(sql).run(...values.flat()),
        prepareSync(sql) {
            const prepared = db.prepare(sql);
            return { executeSync: (args) => prepared.run(...args), finalizeSync() {} };
        },
        withTransactionSync(work) {
            db.exec('BEGIN');
            try {
                work();
                db.exec('COMMIT');
            } catch (err) {
                db.exec('ROLLBACK');
                throw err;
            }
        },
    };
    for (const name of ['getFirst', 'getAll', 'run'])
        adapter[name + 'Async'] = async (...args) => adapter[name + 'Sync'](...args);
    return adapter;
}
const fixtures = {
    'expo-sqlite': { openDatabaseSync },
    'expo-crypto': { randomUUID },
    '../../store/authStore': { useAuthStore: { getState: () => ({ session: null }) } },
    '../services/sync': { useSync: (fn) => fn({ last: '', revision: 0 }) },
};
const load = Module._load;
Module._load = function (id, ...args) {
    return Object.hasOwn(fixtures, id) ? fixtures[id] : load.call(this, id, ...args);
};
require.extensions['.ts'] = (module, file) => {
    module._compile(
        ts.transpileModule(readFileSync(file, 'utf8'), {
            compilerOptions: {
                target: ts.ScriptTarget.ES2022,
                module: ts.ModuleKind.CommonJS,
                esModuleInterop: true,
            },
        }).outputText,
        file,
    );
};
module.exports = { fixtures, storage: require('../src/services/storage/database.ts') };
