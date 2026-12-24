import { msg } from '../../i18n/language';
import { useAuthStore } from '../../store/authStore';

const BASE_URL = process.env.EXPO_PUBLIC_API_BASE_URL;
const active = new Set<AbortController>();
export function cancelRequests() {
    for (const controller of active) controller.abort();
}
export class HttpError extends Error {
    constructor(public status: number) {
        super('HTTP ' + status);
    }
}
export async function apiRequest<T>(
    method: 'GET' | 'POST' | 'PUT' | 'DELETE',
    path: string,
    body?: unknown,
    options?: { expectReceipt?: boolean; requestId?: string },
): Promise<T> {
    const session = useAuthStore.getState().session;
    if (!session || !BASE_URL) throw new Error(msg('Sunucuya bağlanılamadı'));
    const account = session.user.id;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 30000);
    active.add(controller);
    try {
        const res = await fetch(BASE_URL + path, {
            method,
            signal: controller.signal,
            headers: {
                'Content-Type': 'application/json',
                Authorization: 'Bearer ' + session.access_token,
                ...(options?.requestId ? { 'Idempotency-Key': options.requestId } : {}),
            },
            body: body === undefined ? undefined : JSON.stringify(body),
        });
        if (controller.signal.aborted || account !== useAuthStore.getState().session?.user.id)
            throw new Error(msg('Oturum değişti'));
        if (!res.ok) {
            if (res.status === 423 && res.headers?.get('X-Apex-Account') === 'closed')
                useAuthStore.getState().lockAccount(account, 'PENDING');
            throw new HttpError(res.status);
        }
        if (options?.expectReceipt && res.status !== 204 && res.status !== 202) throw new HttpError(res.status);
        const data = res.status === 204 ? '' : await res.text();
        if (controller.signal.aborted || account !== useAuthStore.getState().session?.user.id)
            throw new Error(msg('Oturum değişti'));
        if (options?.expectReceipt && res.status === 202 && !data) throw new Error(msg('Silme doğrulanamadı'));
        return data ? JSON.parse(data) : (undefined as T);
    } finally {
        clearTimeout(timeout);
        active.delete(controller);
    }
}
