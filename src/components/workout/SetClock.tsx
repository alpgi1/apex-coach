import { msg } from '../../i18n/language';
import { useEffect, useState } from 'react';
import { AppState, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Colors as C } from '../../constants/theme';
import { useWorkoutStore } from '../../store/workoutStore';
import type { WorkoutSet } from '../../types/workout.types';
import { clock, type Entry } from '../../utils/setEntry';
import { clearClock, readClock, toggleClock } from '../../utils/workoutClock';

interface Props {
    logId: string;
    set: WorkoutSet;
    draft: Entry;
    cardio: boolean;
}

export default function SetClock({ logId, set, draft, cardio }: Props) {
    const fields = [
        ['workSec', msg('Çalışma (sn)')],
        ['restSec', msg('Ara (sn)')],
        ['cycles', msg('Tur')],
    ] as const;
    const [, redraw] = useState(0);
    const running = set.clockStarted != null;
    const c = readClock(set, draft, cardio, Date.now());
    const plan = set.intervalPlan;
    const update = (next: WorkoutSet | null) => {
        const state = useWorkoutStore.getState();
        const current = state.activeSession?.logs
            .find((l) => l.id === logId)
            ?.sets.find((s) => s.id === set.id);
        if (next && current === set) state.updateSet(logId, next);
    };
    const toggle = () => update(toggleClock(set, draft, cardio, Date.now()));

    useEffect(() => {
        if (!running) return;
        const tick = () => redraw((n) => n + 1);
        const timer = setInterval(tick, 250);
        const sub = AppState.addEventListener('change', (s) => {
            if (s === 'active') tick();
        });
        return () => {
            clearInterval(timer);
            sub.remove();
        };
    }, [running]);

    useEffect(() => {
        if (c.done && running) toggle();
    }, [running, c.done, set]);

    return (
        <View style={styles.container}>
            {plan && set.clockElapsedMs == null && (
                <View style={styles.row}>
                    {fields.map(([key, label]) => (
                        <View key={key} style={{ flexGrow: 1, minWidth: 75 }}>
                            <Text style={styles.label}>{label}</Text>
                            <TextInput
                                accessibilityLabel={msg('Aralık') + ' ' + label}
                                keyboardType="number-pad"
                                style={styles.input}
                                maxLength={4}
                                value={plan[key]}
                                onChangeText={(v) => update({ ...set, intervalPlan: { ...plan, [key]: v } })}
                            />
                        </View>
                    ))}
                </View>
            )}
            {plan && c.plan && (
                <Text accessibilityLiveRegion="polite" style={styles.label}>
                    {c.done ? msg('Turlar tamamlandı') : (c.rest ? msg('Ara') : msg('Çalışma')) + ' · ' + clock(c.remaining)} ·{' '}
                    {c.round}/{c.plan.cycles} {msg('tur')}
                </Text>
            )}
            {c.pauseMs > 0 && (
                <Text style={styles.label}>{msg('Toplam ara ·')} {clock(Math.floor(c.pauseMs / 1000))}</Text>
            )}
            {(c.invalid || c.clockJump) && (
                <Text accessibilityRole="alert" style={styles.warning}>
                    {c.clockJump
                        ? msg('Cihaz saati değişti. Sayacı sıfırla.')
                        : plan
                          ? msg('1–3600 saniye ve 2–100 tur gir.')
                          : msg('Süreyi kontrol et veya sayacı sıfırla.')}
                </Text>
            )}
            <View style={styles.row}>
                <Pressable
                    disabled={c.invalid || c.clockJump || c.done}
                    accessibilityRole="button"
                    onPress={toggle}
                    style={styles.button}
                >
                    <Text style={styles.text}>
                        {c.done ? msg('Tamamlandı') : running ? msg('Duraklat') : c.at ? msg('Sürdür') : msg('Sayacı başlat')} ·{' '}
                        {clock(c.elapsedSec)}
                    </Text>
                </Pressable>
                {(!running && !c.at && !c.invalid) || (!running && plan && set.clockElapsedMs == null) ? (
                    <Pressable
                        accessibilityRole="button"
                        accessibilityState={{ selected: !!plan }}
                        style={styles.button}
                        onPress={() =>
                            update({
                                ...set,
                                intervalPlan: plan ? undefined : { workSec: '30', restSec: '15', cycles: '4' },
                            })
                        }
                    >
                        <Text style={styles.text}>{plan ? msg('Serbest sayaç') : msg('Aralıklar')}</Text>
                    </Pressable>
                ) : (
                    (!running || c.clockJump || c.invalid) && (
                        <Pressable
                            accessibilityRole="button"
                            style={styles.button}
                            onPress={() => update(clearClock(set, draft))}
                        >
                            <Text style={styles.text}>{msg('Sıfırla')}</Text>
                        </Pressable>
                    )
                )}
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    container: { marginTop: 10, gap: 6 },
    row: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
    button: {
        minHeight: 48,
        flexGrow: 1,
        backgroundColor: C.tint,
        borderRadius: 14,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 8,
    },
    text: { fontFamily: 'Outfit_600SemiBold', fontSize: 14, color: C.brand },
    label: { fontFamily: 'Outfit_500Medium', fontSize: 13, color: C.ink, textAlign: 'center', marginBottom: 4 },
    input: {
        minHeight: 48,
        borderWidth: 1,
        borderColor: C.line,
        borderRadius: 12,
        color: C.ink,
        fontSize: 16,
        textAlign: 'center',
    },
    warning: { fontSize: 14, color: C.negative },
});
