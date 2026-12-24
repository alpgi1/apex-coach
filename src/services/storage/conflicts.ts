import { msg } from '../../i18n/language';
import { applyCatalog } from '../api/exerciseApi';
import { randomUUID } from 'expo-crypto';
import db, { owner } from './database';
import { applyRemoteTemplate, insertTemplate, RemoteTemplate } from './templateStorage';
import { applyRemoteWeight, RemoteWeight } from './weightStorage';
import { enqueue, erase, remember, versionString } from './outbox';
import type { WorkoutTemplate } from '../../types/workout.types';

type ConflictRow = {
    kind: 'weight' | 'template' | 'exercise';
    localId: string;
    payload: string;
    remote: string;
};
export type Conflict = ConflictRow & { account: string; sequence: number };
export type Resolution = 'remote' | 'local' | 'copy';

export function listConflicts(): Conflict[] {
    return db
        .getAllSync<ConflictRow & { sequence: number }>(
            `SELECT c.kind,c.localId,p.payload,c.remote,p.seq sequence
        FROM conflicts c JOIN pending p ON p.seq=(SELECT max(seq) FROM pending
           WHERE kind=c.kind AND localId=c.localId) ORDER BY p.seq`,
        )
        .map((row) => ({ ...row, account: owner }));
}

export function resolveConflict(row: Conflict, action: Resolution) {
    if (row.account !== owner) throw Error(msg('Oturum değişti.'));
    const { kind, localId } = row;
    db.withTransactionSync(() => {
        const current = listConflicts().find((c) => c.kind === kind && c.localId === localId);
        if (!current || current.sequence !== row.sequence || current.remote !== row.remote)
            throw Error(msg('Kayıt değişti. Yeniden karşılaştır.'));
        const local = JSON.parse(row.payload);
        const remote = JSON.parse(row.remote);
        if (action === 'copy' && (kind !== 'template' || !local)) throw Error(msg('Kopyalanabilecek bir plan yok.'));
        if (action === 'local' && !remote) throw Error(msg('Silinen planı yeni kopya olarak kaydet.'));
        db.runSync('DELETE FROM pending WHERE kind=? AND localId=?', kind, localId);
        db.runSync('DELETE FROM conflicts WHERE kind=? AND localId=?', kind, localId);
        if (action === 'local') {
            remember(kind, localId, remote.id, versionString(remote));
            enqueue(kind, kind === 'weight' ? 'create' : local ? 'update' : 'delete', localId, local);
            return;
        }
        if (kind === 'exercise') {
            db.runSync("DELETE FROM remote_ids WHERE kind='exercise' AND localId=?", localId);
            applyCatalog([remote], false, true);
            return;
        }
        if (kind === 'weight') {
            applyRemoteWeight(remote as RemoteWeight);
            return;
        }
        if (action === 'copy') {
            const now = new Date().toISOString();
            const copy: WorkoutTemplate = {
                ...local,
                id: randomUUID(),
                name: local.name.slice(0, 80) + ' ' + msg('· Cihaz kopyası'),
                createdAt: now,
                updatedAt: now,
                exercises: local.exercises.map((ex: unknown) => ({ ...(ex as object), id: randomUUID() })),
            };
            insertTemplate(copy);
            enqueue('template', 'create', copy.id, copy);
        }
        if (remote) {
            db.runSync('DELETE FROM deleted_ids WHERE kind=? AND id IN (?,?)', kind, localId, remote.id);
            db.runSync("DELETE FROM remote_ids WHERE kind='template' AND localId=?", localId);
            applyRemoteTemplate(remote as RemoteTemplate);
        } else erase('template', localId, localId);
    });
}
