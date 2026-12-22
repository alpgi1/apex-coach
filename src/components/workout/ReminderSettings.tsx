import { useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import { readReminder, setReminder, isQuiet, weekdayOrder } from '../../services/notifications/workoutReminder';
import { Colors } from '../../constants/theme';

const days = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'];
const time = (h: number) => String(h).padStart(2, '0') + '.00';
function Hour({
    label,
    hour,
    set,
    disabled,
}: {
    label: string;
    hour: number;
    set: (h: number) => void;
    disabled: boolean;
}) {
    return (
        <View className="flex-row items-center flex-wrap">
            <Text className="text-ink flex-1">{label}</Text>
            {[-1, 1].map((step) => (
                <View key={step} className="flex-row items-center">
                    {step === 1 && <Text className="text-ink font-outfit-semibold">{time(hour)}</Text>}
                    <Pressable
                        disabled={disabled}
                        accessibilityRole="button"
                        accessibilityLabel={label + (step === 1 ? ' bir saat sonra' : ' bir saat önce')}
                        className="h-12 w-12 justify-center items-center"
                        onPress={() => set((hour + step + 24) % 24)}
                    >
                        <Text className="text-brand text-xl">{step === 1 ? '+' : '−'}</Text>
                    </Pressable>
                </View>
            ))}
        </View>
    );
}
export default function ReminderSettings() {
    const [current, setCurrent] = useState(readReminder);
    const [draft, change] = useState(current ?? { days: [2], hour: 18, quietStart: 22, quietEnd: 8 });
    const [busy, setBusy] = useState(false);
    const save = async (disable = false) => {
        if (busy) return;
        setBusy(true);
        try {
            await setReminder(disable ? null : draft);
        } catch (e) {
            Alert.alert('Hatırlatıcı ayarlanamadı', e instanceof Error ? e.message : 'Yeniden dene.');
        } finally {
            setBusy(false);
            try {
                setCurrent(readReminder());
            } catch {
                setCurrent(null);
            }
        }
    };
    const invalid = !draft.days.length || isQuiet(draft);
    return (
        <View>
            <Text className="text-ink font-outfit-semibold">Haftalık hatırlatıcı</Text>
            <Text className="text-muted text-sm mt-1">
                {current
                    ? current.days.map((d) => days[d - 1]).join(', ') +
                      ' · ' +
                      time(current.hour) +
                      ', yerel saat'
                    : 'Kapalı'}
            </Text>
            <View className="flex-row flex-wrap my-2">
                {weekdayOrder.map((d) => {
                    const active = draft.days.includes(d);
                    return (
                        <Pressable
                            disabled={busy}
                            key={d}
                            accessibilityRole="checkbox"
                            accessibilityState={{ checked: active }}
                            onPress={() =>
                                change({
                                    ...draft,
                                    days: active ? draft.days.filter((n) => n !== d) : [...draft.days, d],
                                })
                            }
                            style={{
                                minWidth: 48,
                                minHeight: 48,
                                alignItems: 'center',
                                justifyContent: 'center',
                                backgroundColor: active ? Colors.brand : Colors.surface,
                                borderRadius: 15,
                            }}
                        >
                            <Text style={{ color: active ? Colors.surface : Colors.ink }}>{days[d - 1]}</Text>
                        </Pressable>
                    );
                })}
            </View>
            <Hour
                label="Bildirim saati"
                hour={draft.hour}
                set={(hour) => change({ ...draft, hour })}
                disabled={busy}
            />
            <Hour
                label="Sessizlik başlar"
                hour={draft.quietStart}
                set={(quietStart) => change({ ...draft, quietStart })}
                disabled={busy}
            />
            <Hour
                label="Sessizlik biter"
                hour={draft.quietEnd}
                set={(quietEnd) => change({ ...draft, quietEnd })}
                disabled={busy}
            />
            <Text className="text-muted text-sm mb-3">
                {!draft.days.length
                    ? 'En az bir gün seç.'
                    : isQuiet(draft)
                      ? 'Bildirim saati sessiz aralıkta. Saati değiştir.'
                      : draft.quietStart === draft.quietEnd
                        ? 'Sessiz saatler kapalı.'
                        : 'Sessiz saatleri kapatmak için başlangıç ve bitişi eşitle.'}
            </Text>
            <View className="flex-row gap-2">
                {current && (
                    <Pressable
                        accessibilityRole="button"
                        disabled={busy}
                        onPress={() => save(true)}
                        className="bg-soft rounded-full min-h-12 items-center justify-center flex-1"
                    >
                        <Text className="text-ink font-outfit-semibold">Kapat</Text>
                    </Pressable>
                )}
                <Pressable
                    accessibilityRole="button"
                    disabled={busy || invalid}
                    onPress={() => save()}
                    style={{ opacity: busy || invalid ? 0.5 : 1 }}
                    className="bg-brand rounded-full min-h-12 items-center justify-center flex-1"
                >
                    <Text className="text-white font-outfit-semibold">
                        {current ? 'Güncelle' : 'Etkinleştir'}
                    </Text>
                </Pressable>
            </View>
        </View>
    );
}
