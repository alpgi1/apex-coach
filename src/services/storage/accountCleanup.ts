import AsyncStorage from '@react-native-async-storage/async-storage';
import { clearAllData, releaseDatabase, selectDatabase } from './database';
import { purgeDeviceData } from './deviceVault';

const prefix = 'apex-account-closure.';
export const cleanupMarker = (account: string) => prefix + account;
export async function readClosure(account: string) {
    const result = await AsyncStorage.getItem(cleanupMarker(account));
    return result === 'DELETED' || result === 'PENDING' ? result : null;
}

// The identity provider may terminate the session between a confirmed receipt
// and local cleanup. Replay persisted receipts before selecting another database.
// Never touch unclaimed legacy data, other accounts' reminders, or current stores.
export async function resumeClosures(active: string | undefined, cancelled: () => boolean) {
    const keys = await AsyncStorage.getAllKeys();
    let incomplete = false;
    for (const key of keys) {
        if (!key.startsWith(prefix)) continue;
        const id = key.slice(prefix.length);
        if (!id || id === active || !/^[a-zA-Z0-9_-]+$/.test(id)) continue;
        try {
            if (!(await readClosure(id))) continue;
            const legacy = (await AsyncStorage.getItem('apex-original-owner')) === id;
            if (cancelled()) return;
            try {
                selectDatabase(id, legacy);
                clearAllData();
            } finally {
                releaseDatabase();
            }
            await purgeDeviceData(id);
            await AsyncStorage.removeItem(key);
        } catch {
            // Keep the marker for the next launch. One damaged file must not
            // prevent a different person from signing in on the same device.
            incomplete = true;
        }
    }
    return incomplete;
}
