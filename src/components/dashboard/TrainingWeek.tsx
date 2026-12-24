import { countLabel, msg, locale } from '../../i18n/language';
import { activityMetrics } from '../../utils/setEntry';
import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { Colors as C } from '../../constants/theme';
import { WorkoutSession } from '../../types/workout.types';
import { isSameDay } from '../../utils/formatters';

const month = (date: Date) => date.toLocaleDateString(locale(), { month: 'long' });

function shift(date: Date, days: number) {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

export function weekOf(date: Date, history: WorkoutSession[]) {
    const labels = [msg('Pzt'), msg('Sal'), msg('Çar'), msg('Per'), msg('Cum'), msg('Cmt'), msg('Paz')];
    const monday = shift(date, -((date.getDay() + 6) % 7));
    return labels.map((label, i) => {
        const day = shift(monday, i);
        const sessions = history.filter(
            (s) =>
                isSameDay(day, new Date(s.startTime)) &&
                s.endTime &&
                s.logs.some((log) =>
                    log.sets.some(
                        (set) =>
                            set.isCompleted &&
                            (set.setType === 'WORKING' || set.setType === 'DROP') &&
                            (set.reps > 0 || !!set.metric),
                    ),
                ),
        );
        const ms = sessions.reduce(
            (n, s) =>
                n +
                1000 *
                    activityMetrics(
                        s,
                        Math.max(0, Date.parse(s.endTime!) - Date.parse(s.startTime)) / 1000,
                        'KG',
                    ).duration,
            0,
        );
        return { day, label, sessions, ms };
    });
}

type Week = ReturnType<typeof weekOf>;

export function WeekPicker({
    week,
    date,
    onChange,
}: {
    week: Week;
    date: Date;
    onChange: (date: Date) => void;
}) {
    const { width, fontScale } = useWindowDimensions();
    const wrap = fontScale > 1.25 || width < 368;
    return (
        <>
            <View style={styles.row}>
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={msg('Bugüne dön')}
                    onPress={() => onChange(new Date())}
                    style={styles.month}
                >
                    <Ionicons name="calendar-outline" size={16} color={C.muted} />
                    <Text style={styles.label}>
                        {month(date)} {date.getFullYear()}
                    </Text>
                </Pressable>
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={msg('Önceki hafta')}
                    onPress={() => onChange(shift(date, -7))}
                    style={styles.arrow}
                >
                    <Ionicons name="chevron-back" size={17} color={C.muted} />
                </Pressable>
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={msg('Sonraki hafta')}
                    onPress={() => onChange(shift(date, 7))}
                    style={styles.arrow}
                >
                    <Ionicons name="chevron-forward" size={17} color={C.muted} />
                </Pressable>
            </View>
            <View style={[styles.week, wrap ? { flexWrap: 'wrap' } : { marginHorizontal: -6, gap: 0 }]}>
                {week.map(({ day, label, sessions }) => {
                    const selected = isSameDay(day, date);
                    return (
                        <Pressable
                            key={label}
                            accessibilityRole="button"
                            accessibilityLabel={
                                day.getDate() +
                                ' ' +
                                month(day) +
                                ', ' +
                                countLabel(sessions.length, 'antrenman')
                            }
                            accessibilityState={{ selected }}
                            onPress={() => onChange(day)}
                            style={[
                                styles.day,
                                wrap && { flexBasis: '22%', minWidth: 48 },
                                selected && styles.selected,
                            ]}
                        >
                            <Text style={[styles.label, selected && styles.white]}>{label}</Text>
                            <Text style={[styles.num, selected && styles.white]}>{day.getDate()}</Text>
                            <View
                                style={[
                                    styles.dot,
                                    sessions.length > 0 && { backgroundColor: C.positive },
                                    selected && { backgroundColor: C.surface },
                                ]}
                            />
                        </Pressable>
                    );
                })}
            </View>
        </>
    );
}

export function WeekSummary({ week, onPress }: { week: Week; onPress: () => void }) {
    const maximum = Math.max(1, ...week.map((d) => d.ms));
    const totalMs = week.reduce((n, d) => n + d.ms, 0);
    const mins = totalMs > 0 && totalMs < 60000 ? '<1' : Math.round(totalMs / 60000);
    const path = week
        .map(({ ms }, i) => (i ? 'L' : 'M') + (i * 20 + 1) + ' ' + (23 - (20 * ms) / maximum))
        .join(' ');
    return (
        <View style={{ flexDirection: 'row', gap: 12 }}>
            <Pressable onPress={onPress} style={styles.stat} accessibilityRole="button">
                <View style={styles.row}>
                    <Ionicons name="flag-outline" size={16} color={C.brand} />
                    <Text style={styles.label}>{msg('Antrenman')}</Text>
                </View>
                <Text style={styles.value}>{week.reduce((n, d) => n + d.sessions.length, 0)}</Text>
                <View style={{ flexDirection: 'row', gap: 4, alignItems: 'center', height: 25 }}>
                    {week.map((d) => (
                        <View
                            key={d.label}
                            style={{
                                flex: 1,
                                height: 7,
                                borderRadius: 6,
                                backgroundColor: d.sessions.length ? C.brand : C.tint,
                            }}
                        />
                    ))}
                </View>
            </Pressable>
            <Pressable onPress={onPress} style={styles.stat} accessibilityRole="button">
                <View style={styles.row}>
                    <Ionicons name="time-outline" size={17} color={C.brand} />
                    <Text style={styles.label}>{msg('Toplam süre')}</Text>
                </View>
                <Text style={styles.value}>
                    {mins} <Text style={{ fontSize: 16, color: C.muted }}>{msg('dk')}</Text>
                </Text>
                <Svg height={25} width="100%" viewBox="0 0 122 26" preserveAspectRatio="none">
                    <Path d={path + ' L121 25 L1 25 Z'} fill={C.tint} />
                    <Path d={path} fill="none" stroke={C.brand} strokeWidth={2} strokeLinejoin="round" />
                </Svg>
            </Pressable>
        </View>
    );
}

const styles = StyleSheet.create({
    row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    month: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 7, minHeight: 48 },
    arrow: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
    week: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 20, gap: 4 },
    day: { flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: 23, gap: 5 },
    selected: { backgroundColor: C.brand },
    label: { color: C.muted, fontSize: 12, fontFamily: 'Outfit_600SemiBold', flexShrink: 1 },
    num: { color: C.ink, fontSize: 17, fontFamily: 'Outfit_700Bold' },
    white: { color: C.surface },
    dot: { width: 5, height: 5, borderRadius: 3 },
    stat: {
        flex: 1,
        borderRadius: 21,
        backgroundColor: C.surface,
        borderWidth: 1,
        borderColor: C.line,
        padding: 15,
        justifyContent: 'space-between',
    },
    value: { fontSize: 30, letterSpacing: -1, fontFamily: 'Outfit_700Bold', color: C.ink, marginVertical: 7 },
});
