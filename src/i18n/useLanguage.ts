import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';
import { applyLanguage, getLanguage, resolveLanguage, subscribeLanguage, type Language } from './language';

const preferenceKey = 'apex.app.language';

export function useLanguage() {
    return useSyncExternalStore(subscribeLanguage, getLanguage, getLanguage);
}

export async function loadLanguage() {
    let device = 'tr';
    try {
        device = Intl.DateTimeFormat().resolvedOptions().locale;
    } catch {
        // Older runtimes without Intl can still use the explicit selection.
    }
    const saved = await AsyncStorage.getItem(preferenceKey).catch(() => null);
    applyLanguage(resolveLanguage(saved, device));
}

export async function saveLanguage(next: Language) {
    await AsyncStorage.setItem(preferenceKey, next);
    applyLanguage(next);
}
