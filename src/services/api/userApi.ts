import { msg } from '../../i18n/language';
import { apiRequest } from './client';

type State = 'PENDING' | 'DELETED';
export async function deleteAccount(): Promise<State> {
    const result = await apiRequest<{ state: State } | undefined>('DELETE', '/api/v1/user/me', undefined, {
        expectReceipt: true,
    });
    if (result === undefined || result.state === 'DELETED') return 'DELETED';
    if (result.state === 'PENDING') return 'PENDING';
    throw new Error(msg('Silme sonucu doğrulanamadı'));
}

export const deletionStatus = () => apiRequest<{ state: State | 'ACTIVE' }>('GET', '/api/v1/user/me/deletion');
