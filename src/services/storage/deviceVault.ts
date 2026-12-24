import { msg } from '../../i18n/language';
import * as SecureStore from 'expo-secure-store';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system/legacy';

// The registry contains identifiers only. Persist ownership BEFORE writing a secret.
// Serializing edits ensures a delayed write can't recreate a just-purged key.
let tail: Promise<void> = Promise.resolve();
function edit<T>(task: () => Promise<T>) {
    const work = tail.then(task);
    tail = work.then(
        () => {},
        () => {},
    );
    return work;
}
function safe(id: string) {
    if (!id || !/^[A-Za-z0-9_-]+$/.test(id)) throw new Error(msg('Geçersiz kimlik'));
    return id;
}
const registry = (account: string) => 'apex-device-keys.' + safe(account);
const secret = (account: string, id: string) => 'apex.' + safe(account) + '.' + safe(id);
const legacy = (id: string) => 'apex_api_key_' + safe(id);
async function readIndex(account: string): Promise<string[]> {
    const raw = await AsyncStorage.getItem(registry(account));
    const ids = raw === null ? [] : JSON.parse(raw);
    if (!Array.isArray(ids) || ids.some((id) => typeof id !== 'string'))
        throw new Error(msg('Anahtar kaydı okunamadı'));
    return ids.map(safe);
}
async function writeIndex(account: string, ids: string[]) {
    if (ids.length) await AsyncStorage.setItem(registry(account), JSON.stringify([...new Set(ids)]));
    else await AsyncStorage.removeItem(registry(account));
}
async function erase(account: string, id: string) {
    await SecureStore.deleteItemAsync(secret(account, id));
    await SecureStore.deleteItemAsync(legacy(id));
}
export function saveDeviceKey(account: string, id: string, value: string) {
    return edit(async () => {
        await writeIndex(account, [...(await readIndex(account)), safe(id)]);
        await SecureStore.setItemAsync(secret(account, id), value);
    });
}
export function removeDeviceKey(account: string, id: string) {
    return edit(async () => {
        await erase(account, id);
        await writeIndex(
            account,
            (await readIndex(account)).filter((k) => k !== id),
        );
    });
}
// Only register IDs returned by the authenticated list endpoint. Previous versions
// used globally unique server IDs without an account prefix.
export function reconcileDeviceKeys(account: string, keys: { id: string; isActive: boolean }[]) {
    return edit(async () => {
        const active = keys.filter((k) => k.isActive).map((k) => safe(k.id));
        const known = [...new Set([...(await readIndex(account)), ...keys.map((k) => safe(k.id))])];
        await writeIndex(account, known);
        for (const id of known) if (!active.includes(id)) await erase(account, id);
        await writeIndex(account, active);
    });
}
export function readDeviceKey(account: string, id: string) {
    return edit(async () => {
        if (!(await readIndex(account)).includes(id)) return null;
        return (
            (await SecureStore.getItemAsync(secret(account, id))) ??
            (await SecureStore.getItemAsync(legacy(id)))
        );
    });
}

const avatarFolder = (account: string) => FileSystem.documentDirectory + 'apex-avatar-' + safe(account) + '/';
export function saveAvatar(account: string, uri: string) {
    return edit(async () => {
        if (!FileSystem.documentDirectory) throw new Error(msg('Fotoğraf alanı kullanılamıyor'));
        const folder = avatarFolder(account);
        await FileSystem.makeDirectoryAsync(folder, { intermediates: true });
        const to = folder + Date.now() + '.jpg';
        await FileSystem.copyAsync({ from: uri, to });
        return to;
    });
}
export function purgeDeviceData(account: string) {
    return edit(async () => {
        for (const id of await readIndex(account)) await erase(account, id);
        await writeIndex(account, []);
        // Never delete a gallery image or an arbitrary path from the profile.
        if (FileSystem.documentDirectory)
            await FileSystem.deleteAsync(avatarFolder(account), { idempotent: true });
    });
}
