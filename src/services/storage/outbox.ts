import { msg } from '../../i18n/language';
import { randomUUID } from 'expo-crypto';
import db from './database';

export type Kind = 'workout' | 'template' | 'weight' | 'exercise';
export type Operation = 'create' | 'update' | 'delete';
export interface Job {
    seq: number;
    operationId?: string;
    failure?: string;
    kind: Kind;
    localId: string;
    operation: Operation;
    payload: string;
}

let notify: (() => void) | undefined;
export function watchQueue(fn?: () => void) {
    notify = fn;
}
export function enqueue(kind: Kind, operation: Operation, localId: string, body: unknown = null) {
    // Corrections replace a rejected request. Keep uncertain writes and their original retry ids.
    const rejected = db.getFirstSync<{ seq: number; operation: Operation }>(
        "SELECT seq,operation FROM pending WHERE kind=? AND localId=? AND failure IN ('HTTP 400','HTTP 422') ORDER BY seq LIMIT 1",
        kind,
        localId,
    );
    if (rejected) {
        if (rejected.operation === 'create' && operation === 'update') operation = 'create';
        db.runSync('DELETE FROM pending WHERE seq=?', rejected.seq);
        if (rejected.operation === 'create' && operation === 'delete') return;
    }
    db.runSync(
        'INSERT INTO pending(kind,localId,operation,payload,operationId) VALUES(?,?,?,?,?)',
        kind,
        localId,
        operation,
        JSON.stringify(body),
        randomUUID(),
    );
    notify?.();
}

export function remember(kind: Kind, local: string, remote: string, modified?: string) {
    if (!remote) throw new Error(msg('Eksik sunucu kimliği'));
    db.runSync(
        `INSERT INTO remote_ids(kind,localId,remoteId,modified) VALUES(?,?,?,?)
        ON CONFLICT(kind,localId) DO UPDATE SET remoteId=excluded.remoteId,modified=excluded.modified`,
        kind,
        local,
        remote,
        modified ?? null,
    );
}

export function mapping(kind: Kind, id: string) {
    return db.getFirstSync<{ remoteId: string; modified: string | null }>(
        'SELECT remoteId,modified FROM remote_ids WHERE kind=? AND localId=?',
        kind,
        id,
    );
}

export function blocked(kind: Kind, local: string, remote: string) {
    return (
        !!db.getFirstSync('SELECT 1 FROM deleted_ids WHERE kind=? AND id IN (?,?)', kind, local, remote) ||
        !!db.getFirstSync('SELECT 1 FROM pending WHERE kind=? AND localId=?', kind, local)
    );
}

export function erase(kind: 'workout' | 'template', local: string, remote?: string) {
    // A delete from another device must never discard an offline edit.
    if (
        remote &&
        kind === 'template' &&
        db.getFirstSync(
            "SELECT 1 FROM pending WHERE kind='template' AND localId=? AND operation='update'",
            local,
        )
    ) {
        captureConflict(kind, local, null);
        return;
    }
    db.runSync('DELETE FROM conflicts WHERE kind=? AND localId=?', kind, local);
    const table = kind === 'workout' ? 'workout_sessions' : 'workout_templates';
    db.runSync(`DELETE FROM ${table} WHERE id=?`, local);
    db.runSync('INSERT OR IGNORE INTO deleted_ids VALUES(?,?)', kind, local);
    if (remote) {
        db.runSync('INSERT OR IGNORE INTO deleted_ids VALUES(?,?)', kind, remote);
        db.runSync('DELETE FROM pending WHERE kind=? AND localId=?', kind, local);
    } else {
        db.runSync("DELETE FROM pending WHERE kind=? AND localId=? AND operation='update'", kind, local);
        enqueue(kind, 'delete', local);
    }
}

// Keep the server revision opaque to phone clocks. Older installations have an ISO timestamp here.
type Versioned = { revision?: number; updatedAt?: string };
export function versionString(row: Versioned) {
    return row.revision != null ? 'v' + row.revision : row.updatedAt;
}
export function revisionOf(version?: string | null) {
    return version && /^v\d+$/.test(version) ? Number(version.slice(1)) : -1;
}
export function isOlder(previous: string | undefined | null, row: Versioned) {
    if (!previous) return false;
    if (row.revision != null) return revisionOf(previous) >= row.revision;
    return revisionOf(previous) >= 0 || (!!row.updatedAt && Date.parse(previous) >= Date.parse(row.updatedAt));
}

export function captureConflict(kind: 'weight' | 'template' | 'exercise', local: string, remote: unknown) {
    const stale =
        remote === null ||
        db.getFirstSync("SELECT 1 FROM pending WHERE kind=? AND localId=? AND failure='conflict'", kind, local);
    if (!stale) return false;
    const latest = db.getFirstSync<Job>(
        'SELECT * FROM pending WHERE kind=? AND localId=? ORDER BY seq DESC LIMIT 1',
        kind,
        local,
    );
    if (!latest) return false;
    db.runSync(
        'INSERT OR REPLACE INTO conflicts(kind,localId,payload,remote) VALUES(?,?,?,?)',
        kind,
        local,
        latest.payload,
        JSON.stringify(remote),
    );
    db.runSync("UPDATE pending SET failure='conflict' WHERE kind=? AND localId=?", kind, local);
    return true;
}
