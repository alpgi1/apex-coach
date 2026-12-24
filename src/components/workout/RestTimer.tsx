import { msg } from '../../i18n/language';
import { Colors } from '../../constants/theme';
import { Ionicons } from '@expo/vector-icons';
import * as Notifications from 'expo-notifications';
import { useEffect, useRef, useState } from 'react';
import { AppState, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import type { RestPeriod } from '../../types/workout.types';
import { remainingRest } from '../../utils/finalizeWorkout';
import { clock as formatTime } from '../../utils/setEntry';

const identifier = 'apex-rest';
let queue = Promise.resolve();
function setNotification(rest?: RestPeriod) {
    if (Platform.OS === 'web') return;
    queue = queue
        .then(async () => {
            await Notifications.cancelScheduledNotificationAsync(identifier).catch(() => {});
            if (!rest || !(await Notifications.getPermissionsAsync()).granted) return;
            const seconds = remainingRest(rest, Date.now());
            if (seconds)
                await Notifications.scheduleNotificationAsync({
                    identifier,
                    content: { title: msg('Dinlenme bitti'), body: msg('Hazırsan sıradaki sete geç.'), sound: true },
                    trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds },
                });
        })
        .catch(() => {});
}
export default function RestTimer({ rest, onDismiss }: { rest: RestPeriod; onDismiss: () => void }) {
    const [remaining, setRemaining] = useState(() => remainingRest(rest, Date.now()));
    const dismiss = useRef(onDismiss);
    dismiss.current = onDismiss;
    useEffect(() => {
        const tick = () => {
            const left = remainingRest(rest, Date.now());
            setRemaining(left);
            if (!left) dismiss.current();
        };
        tick();
        const id = setInterval(tick, 300);
        const sub = AppState.addEventListener('change', (s) => {
            if (s === 'active') tick();
        });
        setNotification(rest);
        return () => {
            clearInterval(id);
            sub.remove();
            setNotification();
        };
    }, [rest]);
    const progress = remaining / rest.durationSec;
    const isFinished = !remaining;
    return (
        <View style={styles.container}>
            <View style={styles.bar}>
                {/* Progress background */}
                <View style={[styles.progressBg, { width: `${progress * 100}%` }]} />

                <View style={styles.content}>
                    <View style={styles.left}>
                        <Ionicons
                            name={isFinished ? 'checkmark-circle' : 'timer-outline'}
                            size={20}
                            color={isFinished ? Colors.positive : Colors.brand}
                        />
                        <Text style={[styles.label, isFinished && styles.labelFinished]}>
                            {isFinished ? msg('Dinlenme bitti') : msg('Dinlenme')}
                        </Text>
                    </View>

                    <View style={styles.right}>
                        <Text style={[styles.time, isFinished && styles.timeFinished]}>
                            {formatTime(remaining)}
                        </Text>
                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={msg('Sayacı kapat')}
                            onPress={onDismiss}
                            hitSlop={8}
                            style={styles.dismissBtn}
                        >
                            <Ionicons name="close" size={16} color={Colors.muted} />
                        </Pressable>
                    </View>
                </View>
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {},
    bar: {
        backgroundColor: Colors.surface,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: Colors.line,
        overflow: 'hidden',
    },
    progressBg: {
        position: 'absolute',
        top: 0,
        left: 0,
        bottom: 0,
        backgroundColor: 'rgba(74,158,255,0.15)',
    },
    content: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 16,
        paddingVertical: 4,
        flexWrap: 'wrap',
    },
    left: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
    },
    right: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
    },
    label: {
        color: Colors.ink,
        fontSize: 15,
        fontWeight: '600',
    },
    labelFinished: {
        color: Colors.positive,
    },
    time: {
        color: Colors.brand,
        fontSize: 20,
        fontWeight: '700',
        fontVariant: ['tabular-nums'],
        minWidth: 48,
        textAlign: 'right',
    },
    timeFinished: {
        color: Colors.positive,
    },
    dismissBtn: {
        width: 48,
        height: 48,
        borderRadius: 14,
        backgroundColor: Colors.soft,
        alignItems: 'center',
        justifyContent: 'center',
    },
});
