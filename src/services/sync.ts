import { msg } from '../i18n/language';
import { randomUUID } from 'expo-crypto';
import { create } from 'zustand';
import { useAuthStore } from '../store/authStore';
import { useWorkoutStore } from '../store/workoutStore';
import db, { owner } from './storage/database';
import {
    Job,
    captureConflict,
    erase,
    mapping,
    remember,
    revisionOf,
    versionString,
    watchQueue,
} from './storage/outbox';
import { apiRequest, HttpError } from './api/client';
import { putCustomExercise, syncExercisesFromBackend } from './api/exerciseApi';
import { postWorkout, deleteWorkoutFromBackend, fetchWorkouts } from './api/workoutApi';
import { createTemplate, deleteTemplate, updateTemplate, fetchTemplates } from './api/templateApi';
import { postBodyWeight, fetchBodyWeights } from './api/weightApi';
import { upsertWorkoutsFromBackend } from './storage/workoutStorage';
import { upsertTemplatesFromBackend } from './storage/templateStorage';
import { upsertWeightLogsFromBackend } from './storage/weightStorage';

const initial = { pending: 0, busy: false, failed: false, last: '', status: '', revision: 0 };
export const useSync = create(() => initial);
let epoch = 0;
type Deleted = { kind: 'workout' | 'template'; remoteId: string; clientId?: string };
function count() {
    return db.getFirstSync<{ n: number }>('SELECT count(*) n FROM pending')!.n;
}

async function send(job: Job) {
    const { kind, operation, localId } = job;
    const remote = mapping(kind, localId)?.remoteId ?? localId;
    const body = JSON.parse(job.payload);
    const base = revisionOf(mapping(kind, localId)?.modified);
    const op = job.operationId ?? randomUUID();
    if (!job.operationId) db.runSync('UPDATE pending SET operationId=? WHERE seq=?', op, job.seq);
    if (kind === 'exercise') return await putCustomExercise(body, base, op);
    if (kind === 'weight') {
        return (await postBodyWeight(body.date, body.weightKg, body.notes, base, op, body.zone)).data;
    }
    if (operation === 'delete') {
        if (kind === 'workout') await deleteWorkoutFromBackend(remote);
        else await deleteTemplate(remote, base);
        return;
    }
    if (kind === 'workout') return { id: (await postWorkout(body)).id, updatedAt: undefined };
    return (operation === 'create' ? await createTemplate(body) : await updateTemplate(remote, body, base, op))
        .data;
}

export async function syncNow() {
    const session = useAuthStore.getState().session;
    if (!session || session.user.id !== owner || useSync.getState().busy) return;
    const start = epoch;
    const current = () =>
        epoch === start && owner === session.user.id && useAuthStore.getState().session?.user.id === owner;
    useSync.setState({ busy: true, pending: count(), status: '' });
    let failed = false;
    let status = '';
    const timer = setTimeout(() => {
        if (current()) useSync.setState({ status: msg('Bağlantı yavaş. Kayıtların cihazda tutuluyor.') });
    }, 8000);
    try {
        // Preserve order within one object. A bad row must not block other sessions.
        const locked = new Set<string>();
        for (const job of db.getAllSync<Job>('SELECT * FROM pending ORDER BY seq')) {
            if (!current()) return;
            const key = job.kind + job.localId;
            if (locked.has(key) || !db.getFirstSync('SELECT 1 FROM pending WHERE seq=?', job.seq)) continue;
            if (job.failure === 'conflict') {
                locked.add(key);
                failed = true;
                status = msg('İki sürüm var. Profilde karşılaştır.');
                continue;
            }
            try {
                const row = await send(job);
                if (!current()) return;
                db.withTransactionSync(() => {
                    if (row) remember(job.kind, job.localId, row.id, versionString(row));
                    db.runSync('DELETE FROM pending WHERE seq=?', job.seq);
                });
            } catch (err) {
                if (!current()) return;
                if (
                    err instanceof HttpError &&
                    (job.kind === 'template' || job.kind === 'workout') &&
                    (err.status === 410 || (job.operation === 'delete' && err.status === 404))
                ) {
                    const kind = job.kind;
                    db.withTransactionSync(() =>
                        erase(kind, job.localId, mapping(kind, job.localId)?.remoteId ?? job.localId),
                    );
                    continue;
                }
                if (
                    job.kind === 'template' &&
                    job.operation === 'update' &&
                    err instanceof HttpError &&
                    err.status === 404
                ) {
                    captureConflict('template', job.localId, null);
                    failed = true;
                    locked.add(key);
                    continue;
                }
                failed = true;
                locked.add(key);
                const reason =
                    err instanceof HttpError
                        ? err.status === 409 &&
                          (job.kind === 'weight' || job.kind === 'template' || job.kind === 'exercise')
                            ? 'conflict'
                            : 'HTTP ' + err.status
                        : 'offline';
                status =
                    reason === 'conflict'
                        ? msg('İki sürüm var. Profilde karşılaştır.')
                        : reason === 'offline'
                          ? msg('Ağa ulaşılamadı. Kayıtların cihazda.')
                          : msg('Gönderilemeyen kayıtları profilden incele.');
                db.runSync('UPDATE pending SET attempts=attempts+1, failure=? WHERE seq=?', reason, job.seq);
                if (!(err instanceof HttpError)) break;
            }
        }
        if (!current()) return;
        const deleted = await apiRequest<Deleted[]>('GET', '/api/v1/sync/deletions');
        if (!current()) return;
        if (Array.isArray(deleted))
            db.withTransactionSync(() => {
                for (const row of deleted) erase(row.kind, row.clientId ?? row.remoteId, row.remoteId);
            });
        await syncExercisesFromBackend();
        if (!current()) return;
        let cursor: { id: string; startTime: string } | undefined;
        for (let page = 0; ; page++) {
            const { data } = await fetchWorkouts(page, 100, cursor);
            if (!current()) return;
            await upsertWorkoutsFromBackend(data.content);
            if (!current()) return;
            if (data.last || data.content.length < 100) break;
            const lastRow = data.content[data.content.length - 1];
            if (lastRow.id === cursor?.id) throw Error(msg('Sayfa ilerlemedi'));
            cursor = lastRow;
        }
        const plans = await fetchTemplates();
        if (!current()) return;
        await upsertTemplatesFromBackend(plans.data);
        if (!current()) return;
        const measurements = await fetchBodyWeights();
        if (!current()) return;
        await upsertWeightLogsFromBackend(measurements.data);
        if (!current()) return;
        if (db.getFirstSync("SELECT 1 FROM pending WHERE failure='conflict'")) {
            failed = true;
            status = msg('İki sürüm var. Profilde karşılaştır.');
        }
        if (failed || count()) return;
        const last = new Date().toISOString();
        db.runSync("INSERT OR REPLACE INTO app_meta VALUES('lastSync',?)", last);
        useSync.setState({ last });
    } catch (err) {
        failed = true;
        if (!status)
            status =
                err instanceof HttpError
                    ? msg('Sunucu hatası ·') + ' ' + err.status
                    : msg('Eşitleme kesildi. Kayıtların cihazda.');
    } finally {
        clearTimeout(timer);
        if (current()) {
            useSync.setState((current) => ({
                busy: false,
                failed,
                pending: count(),
                status,
                revision: current.revision + 1,
            }));
            useWorkoutStore.setState((state) => ({ historyRevision: state.historyRevision + 1 }));
        }
    }
}

export function startSync() {
    const last =
        db.getFirstSync<{ value: string }>("SELECT value FROM app_meta WHERE key='lastSync'")?.value ?? '';
    useSync.setState({ ...initial, last, pending: count() });
    let wake: ReturnType<typeof setTimeout>;
    watchQueue(() => {
        clearTimeout(wake);
        wake = setTimeout(() => {
            if (owner) {
                useSync.setState({ pending: count() });
                void syncNow();
            }
        }, 300);
    });
    const timer = setInterval(() => {
        if (owner && (count() || useSync.getState().failed)) void syncNow();
    }, 30000);
    void syncNow();
    return () => {
        epoch++;
        clearTimeout(wake);
        clearInterval(timer);
        watchQueue(undefined);
        useSync.setState(initial);
    };
}
