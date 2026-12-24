import { msg } from '../../i18n/language';
import { useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import { readReminder, setReminder, isQuiet, weekdayOrder } from '../../services/notifications/workoutReminder';
import { Colors } from '../../constants/theme';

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
                        accessibilityLabel={label + (step === 1 ? ' ' + msg('bir saat sonra') : ' ' + msg('bir saat önce'))}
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
    const days = [msg('Paz'), msg('Pzt'), msg('Sal'), msg('Çar'), msg('Per'), msg('Cum'), msg('Cmt')];
    const [current, setCurrent] = useState(readReminder);
    const [draft, change] = useState(current ?? { days: [2], hour: 18, quietStart: 22, quietEnd: 8 });
    const [busy, setBusy] = useState(false);
    const save = async (disable = false) => {
        if (busy) return;
        setBusy(true);
        try {
            await setReminder(disable ? null : draft);
        } catch (e) {
            Alert.alert(msg('Hatırlatıcı ayarlanamadı'), e instanceof Error ? e.message : msg('Yeniden dene.'));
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
            <Text className="text-ink font-outfit-semibold">{msg('Haftalık hatırlatıcı')}</Text>
            <Text className="text-muted text-sm mt-1">
                {current
                    ? current.days.map((d) => days[d - 1]).join(', ') +
                      ' · ' +
                      time(current.hour) +
                      msg(', yerel saat')
                    : msg('Kapalı')}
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
                label={msg('Bildirim saati')}
                hour={draft.hour}
                set={(hour) => change({ ...draft, hour })}
                disabled={busy}
            />
            <Hour
                label={msg('Sessizlik başlar')}
                hour={draft.quietStart}
                set={(quietStart) => change({ ...draft, quietStart })}
                disabled={busy}
            />
            <Hour
                label={msg('Sessizlik biter')}
                hour={draft.quietEnd}
                set={(quietEnd) => change({ ...draft, quietEnd })}
                disabled={busy}
            />
            <Text className="text-muted text-sm mb-3">
                {!draft.days.length
                    ? msg('En az bir gün seç.')
                    : isQuiet(draft)
                      ? msg('Bildirim saati sessiz aralıkta. Saati değiştir.')
                      : draft.quietStart === draft.quietEnd
                        ? msg('Sessiz saatler kapalı.')
                        : msg('Sessiz saatleri kapatmak için başlangıç ve bitişi eşitle.')}
            </Text>
            <View className="flex-row gap-2">
                {current && (
                    <Pressable
                        accessibilityRole="button"
                        disabled={busy}
                        onPress={() => save(true)}
                        className="bg-soft rounded-full min-h-12 items-center justify-center flex-1"
                    >
                        <Text className="text-ink font-outfit-semibold">{msg('Kapat')}</Text>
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
                        {current ? msg('Güncelle') : msg('Etkinleştir')}
                    </Text>
                </Pressable>
            </View>
        </View>
    );
}
