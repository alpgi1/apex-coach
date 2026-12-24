import { english } from './english.ts';

export type Language = 'tr' | 'en';
type Message = keyof typeof english;
const listeners = new Set<() => void>();
let current: Language = 'tr';

export const getLanguage = () => current;
export const locale = () => current === 'en' ? 'en-US' : 'tr-TR';
export const decimalSeparator = () => current === 'en' ? '.' : ',';

export function resolveLanguage(saved: string | null, device: string): Language {
    if (saved === 'tr' || saved === 'en') return saved;
    return /^tr(?:[-_]|$)/i.test(device) ? 'tr' : 'en';
}

export function applyLanguage(language: Language) {
    if (current === language) return;
    current = language;
    listeners.forEach(notify => notify());
}

export function subscribeLanguage(notify: () => void) {
    listeners.add(notify);
    return () => { listeners.delete(notify); };
}

// Turkish source strings are keys. Only translate app copy, never user text or database IDs.
export function msg(key: Message, ...values: (string | number)[]): string {
    const template = current === 'en' ? english[key] : key;
    return values.length ? template.replace(/\$(\d+)/g, (_, i) => String(values[Number(i)])) : template;
}

const singular = {
    'set': 'set', 'hareket': 'exercise', 'hafta': 'week', 'seans': 'session',
    'antrenman': 'workout', 'kayıtlı plan': 'saved plan', 'bekleyen işlem': 'pending change',
    'tekrar': 'rep', 'tur': 'round', 'etap': 'interval', 'taslak kaydedilmeyecek.': 'draft won’t be saved.',
} as const;

export function countLabel(count: number, key: keyof typeof singular) {
    const word = current === 'en' && count === 1 ? singular[key] : msg(key);
    return count + ' ' + word;
}
