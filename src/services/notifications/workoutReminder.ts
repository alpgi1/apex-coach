import { msg } from '../../i18n/language';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import db from '../storage/database';

const id = 'workout-reminder';
export type Reminder = { days: number[]; hour: number; quietStart: number; quietEnd: number };
export const weekdayOrder = [2, 3, 4, 5, 6, 7, 1];
const isHour = (n: unknown): n is number => Number.isInteger(n) && Number(n) >= 0 && Number(n) < 24;
export const isQuiet = ({ hour, quietStart, quietEnd }: Reminder) =>
    quietStart > quietEnd ? hour >= quietStart || hour < quietEnd : hour >= quietStart && hour < quietEnd;
export function reminderPlan(value: unknown): Reminder | null {
    if (!value || typeof value !== 'object') return null;
    const input = value as Partial<Reminder> & { day?: number };
    const { hour, quietStart = 0, quietEnd = 0 } = input;
    const days = input.days ?? [input.day];
    if (
        !Array.isArray(days) ||
        !days.length ||
        !days.every((d) => typeof d === 'number' && weekdayOrder.includes(d)) ||
        !isHour(hour) ||
        !isHour(quietStart) ||
        !isHour(quietEnd)
    )
        return null;
    const plan = { days: weekdayOrder.filter((d) => days.includes(d)), hour, quietStart, quietEnd };
    return isQuiet(plan) ? null : plan;
}
export function readReminder(): Reminder | null {
    const row = db.getFirstSync<{ value: string }>("SELECT value FROM app_meta WHERE key='reminder'");
    if (!row) return null;
    try {
        return reminderPlan(JSON.parse(row.value));
    } catch {
        return null;
    }
}

// Serialize startup reconciliation and settings edits across account transitions.
let queue = Promise.resolve();
function serialized(task: () => Promise<void>) {
    const operation = queue.then(task);
    queue = operation.catch(() => {});
    return operation;
}
async function clearSchedule() {
    if (Platform.OS === 'web') return;
    const result = await Promise.allSettled(
        [id, ...weekdayOrder.map((d) => id + '-' + d)].map((key) =>
            Notifications.cancelScheduledNotificationAsync(key),
        ),
    );
    if (result.some((r) => r.status === 'rejected'))
        throw Error(msg('Eski bildirimler kaldırılamadı. Tekrar dene.'));
}
export const cancelReminders = () => serialized(clearSchedule);
function replace(value: Reminder | null, restore = false) {
    const handle = db;
    return serialized(async () => {
        if (handle !== db) return;
        if (Platform.OS === 'web') throw Error(msg('Hatırlatıcılar mobil uygulamada kullanılabilir.'));
        const next = reminderPlan(value);
        if (value && !next) throw Error(msg('En az bir gün ve sessiz saatlerin dışında bir zaman seç.'));
        if (next) {
            if (Platform.OS === 'android')
                await Notifications.setNotificationChannelAsync('training', {
                    name: msg('Antrenman hatırlatıcıları'),
                    importance: Notifications.AndroidImportance.DEFAULT,
                });
            if (handle !== db) return;
            let permission = await Notifications.getPermissionsAsync();
            if (handle !== db) return;
            if (
                !restore &&
                !permission.granted &&
                permission.canAskAgain &&
                permission.status === 'undetermined'
            )
                permission = await Notifications.requestPermissionsAsync();
            if (handle !== db) return;
            if (!permission.granted) {
                if (restore) {
                    await clearSchedule();
                    if (handle === db) handle.runSync("DELETE FROM app_meta WHERE key='reminder'");
                    return;
                }
                throw Error(msg('Bildirim izni kapalı. Cihaz ayarlarından izin verebilirsin.'));
            }
        }
        await clearSchedule();
        if (handle !== db) return;
        handle.runSync("DELETE FROM app_meta WHERE key='reminder'");
        if (!next) return;
        try {
            for (const day of next.days) {
                await Notifications.scheduleNotificationAsync({
                    identifier: id + '-' + day,
                    content: { title: 'Apex Coach', body: msg('Planına göz atmak ister misin?') },
                    trigger: {
                        type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
                        weekday: day,
                        hour: next.hour,
                        minute: 0,
                        channelId: 'training',
                    },
                });
                if (handle !== db) {
                    await clearSchedule();
                    return;
                }
            }
            handle.runSync("INSERT OR REPLACE INTO app_meta VALUES ('reminder',?)", JSON.stringify(next));
        } catch {
            await clearSchedule();
            throw Error(msg('Bildirimler planlanamadı. Hatırlatıcı kapatıldı. Tekrar dene.'));
        }
    });
}
export const restoreReminders = () => replace(readReminder(), true);
export const setReminder = (value: Reminder | null) => replace(value);
