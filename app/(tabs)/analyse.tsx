import { countLabel, msg } from '../../src/i18n/language';
import { useLanguage } from '../../src/i18n/useLanguage';
import {
    targetSummary,
    activityMetrics,
    activitySummary,
    measurementSummary,
    clock,
} from '../../src/utils/setEntry';
import { useUserStore } from '../../src/store/userStore';
import { useWorkoutStore } from '../../src/store/workoutStore';
import { Colors } from '../../src/constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Body from 'react-native-body-highlighter';

import AnimatedBackground from '../../src/components/layout/AnimatedBackground';
import SkeletonBox from '../../src/components/ui/SkeletonBox';
import { computeWeeklyMuscleHeatmap, progressLabel } from '../../src/services/analytics/computeAnalytics';
import { getAllExercises } from '../../src/services/storage/exerciseStorage';
import {
    deleteWorkoutSession,
    getWorkoutHistory,
    getRecentWeek,
} from '../../src/services/storage/workoutStorage';
import { ExerciseMetadata } from '../../src/types/exercise.types';
import { WorkoutSession } from '../../src/types/workout.types';
import { formatDate, formatDuration, formatVolume, getRpeTextClass } from '../../src/utils/formatters';

/* ──────────────────────── stat cards ─────────────────────────── */

/* ──────────────────────── main screen ────────────────────────── */

export default function AnalyseScreen() {
    useLanguage();
    const STAT_CARDS = [
        {
            icon: 'bar-chart-outline' as const,
            title: msg('Hacim değişimi'),
            desc: msg('Son 8 haftanın antrenman hacmi'),
            route: '/analyse/volume',
        },
        {
            icon: 'radio-button-on-outline' as const,
            title: msg('Kas dağılımı'),
            desc: msg('Kas gruplarına göre hacim'),
            route: '/analyse/muscle-split',
        },
    ];
    const unit = useUserStore((s) => s.weightUnit);
    const router = useRouter();
    const historyRevision = useWorkoutStore((state) => state.historyRevision);
    const [history, setHistory] = useState<WorkoutSession[]>([]);
    const [exerciseMap, setExerciseMap] = useState<Map<string, ExerciseMetadata>>(new Map());
    const [isLoading, setIsLoading] = useState<boolean>(true);
    const [week, setWeek] = useState<WorkoutSession[]>([]);
    const [loadError, setLoadError] = useState(false);
    const [retry, setRetry] = useState(0);
    const [expanded, setExpanded] = useState<Record<string, boolean>>({});
    const INITIAL_HISTORY_COUNT = 5;
    const PAGE_SIZE = 10;
    const [visibleCount, setVisibleCount] = useState(INITIAL_HISTORY_COUNT);

    useFocusEffect(
        useCallback(() => {
            let cancelled = false;
            const load = async () => {
                setLoadError(false);
                try {
                    const [sessions, exercises, recent] = await Promise.all([
                        getWorkoutHistory(visibleCount + 1),
                        getAllExercises(),
                        getRecentWeek(),
                    ]);
                    if (cancelled) return;
                    setHistory(sessions);
                    setWeek(recent);
                    setExerciseMap(new Map(exercises.map((e) => [e.id, e])));
                } catch (error) {
                    if (!cancelled) setLoadError(true);
                } finally {
                    if (!cancelled) setIsLoading(false);
                }
            };
            load();
            return () => {
                cancelled = true;
            };
        }, [historyRevision, visibleCount, retry]),
    );

    const heatmap = useMemo(() => computeWeeklyMuscleHeatmap(week, exerciseMap), [week, exerciseMap]);

    const toggleExpand = (sessionId: string) => {
        setExpanded((prev) => ({ ...prev, [sessionId]: !prev[sessionId] }));
    };

    const handleDelete = (session: WorkoutSession) => {
        Alert.alert(msg('Antrenmanı sil'), msg('“$0” silinsin mi? Bu işlem geri alınamaz.', session.name), [
            { text: msg('Vazgeç'), style: 'cancel' },
            {
                text: msg('Sil'),
                style: 'destructive',
                onPress: async () => {
                    await deleteWorkoutSession(session.id);
                    setRetry((x) => x + 1);
                },
            },
        ]);
    };

    /* ═══════════════════ LOADING STATE ═══════════════════════ */
    if (isLoading) {
        return (
            <View style={styles.root}>
                <AnimatedBackground />
                <SafeAreaView edges={['top']} style={{ flex: 1 }}>
                    <ScrollView scrollEnabled={false} contentContainerStyle={{ paddingBottom: 100 }}>
                        {/* Header */}
                        <View className="px-5 pt-3 pb-4">
                            <SkeletonBox width={120} height={28} borderRadius={8} />
                        </View>
                        {/* Body heatmap */}
                        <View className="px-4 mb-4">
                            <SkeletonBox height={220} borderRadius={16} />
                        </View>
                        {/* Stats section label */}
                        <View className="px-4 mb-2">
                            <SkeletonBox width={80} height={12} borderRadius={6} style={{ marginBottom: 10 }} />
                            <SkeletonBox height={62} borderRadius={16} style={{ marginBottom: 8 }} />
                            <SkeletonBox height={62} borderRadius={16} style={{ marginBottom: 8 }} />
                        </View>
                        {/* Divider */}
                        <View className="h-px bg-surface mx-5 mb-4" />
                        {/* History header */}
                        <View className="px-5 mb-3">
                            <SkeletonBox width={130} height={16} borderRadius={6} />
                        </View>
                        {/* History items */}
                        <View className="px-4">
                            <SkeletonBox height={88} borderRadius={16} style={{ marginBottom: 12 }} />
                            <SkeletonBox height={88} borderRadius={16} style={{ marginBottom: 12 }} />
                            <SkeletonBox height={88} borderRadius={16} style={{ marginBottom: 12 }} />
                        </View>
                    </ScrollView>
                </SafeAreaView>
            </View>
        );
    }

    /* ═══════════════════ EMPTY STATE ═════════════════════════ */
    if (loadError)
        return (
            <SafeAreaView className="flex-1 bg-canvas items-center justify-center">
                <Text className="text-ink">{msg('Geçmiş okunamadı.')}</Text>
                <Pressable accessibilityRole="button" className="p-4" onPress={() => setRetry((x) => x + 1)}>
                    <Text className="text-brand">{msg('Tekrar dene')}</Text>
                </Pressable>
            </SafeAreaView>
        );
    if (history.length === 0) {
        return (
            <View style={styles.root}>
                <AnimatedBackground />
                <SafeAreaView
                    edges={['top']}
                    style={{ flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 24 }}
                >
                    <Ionicons name="analytics-outline" size={64} color={Colors.muted} />
                    <Text className="text-ink text-xl font-outfit-bold mt-4 text-center">{msg('Henüz kayıt yok')}</Text>
                    <Text className="text-muted text-sm mt-2 text-center">
                        {msg('İlk antrenmanını bitirdiğinde gelişimini burada görebilirsin.')}
                    </Text>
                </SafeAreaView>
            </View>
        );
    }

    /* ═══════════════════ MAIN CONTENT ════════════════════════ */
    return (
        <View style={styles.root}>
            <AnimatedBackground />
            <SafeAreaView edges={['top']} style={{ flex: 1 }}>
                <ScrollView
                    className="flex-1"
                    contentContainerStyle={{ paddingBottom: 100 }}
                    showsVerticalScrollIndicator={false}
                >
                    {/* ── HEADER ──────────────────────────────── */}
                    <View className="px-5 pt-3 pb-4">
                        <Text className="text-ink text-2xl font-outfit-bold">{msg('Gelişim')}</Text>
                    </View>

                    {/* ── BODY HEAT MAP ───────────────────────── */}
                    <View className="px-4 mb-2">
                        <View className="flex-row items-center justify-between mb-2 px-1">
                            <Text className="text-muted text-xs font-outfit-semibold uppercase tracking-wider">
                                {msg('Son 7 gün')}
                            </Text>
                            {heatmap.length === 0 && (
                                <Text className="text-muted text-xs italic">{msg('Bölgesel set kaydı yok')}</Text>
                            )}
                        </View>
                        <View className="flex-row justify-center">
                            <Body
                                data={heatmap.map((m) => ({ slug: m.slug, intensity: m.intensity }))}
                                side="front"
                                scale={0.9}
                                colors={['#ADB9FF', '#7285F1', Colors.brand]}
                                defaultFill={Colors.line}
                                border="none"
                            />
                            <Body
                                data={heatmap.map((m) => ({ slug: m.slug, intensity: m.intensity }))}
                                side="back"
                                scale={0.9}
                                colors={['#ADB9FF', '#7285F1', Colors.brand]}
                                defaultFill={Colors.line}
                                border="none"
                            />
                        </View>
                    </View>

                    <Text className="text-muted text-xs text-center mb-4">
                        {msg('Son 7 gün · 1–3, 4–7 ve 8+ bölgesel çalışma seti')}
                    </Text>
                    {/* ── STATISTICS CARDS ────────────────────── */}
                    <View className="px-4 mb-4">
                        <Text className="text-muted text-xs font-outfit-semibold uppercase tracking-wider mb-2 px-1">
                            {msg('İstatistikler')}
                        </Text>
                        {STAT_CARDS.map((card) => (
                            <Pressable
                                key={card.route}
                                onPress={() => router.push(card.route as never)}
                                className="active:opacity-70"
                            >
                                <View
                                    style={styles.statCard}
                                    className="flex-row items-center px-4 py-3.5 mb-2"
                                >
                                    <View style={styles.statIcon} className="mr-3">
                                        <Ionicons name={card.icon} size={20} color={Colors.brand} />
                                    </View>
                                    <View className="flex-1">
                                        <Text className="text-ink font-outfit-semibold text-sm">
                                            {card.title}
                                        </Text>
                                        <Text className="text-muted text-xs mt-0.5">{card.desc}</Text>
                                    </View>
                                    <Ionicons name="chevron-forward" size={16} color={Colors.muted} />
                                </View>
                            </Pressable>
                        ))}
                    </View>

                    {/* ── DIVIDER ─────────────────────────────── */}
                    <View className="h-px bg-surface mx-5 mb-4" />

                    {/* ── HISTORY HEADER ──────────────────────── */}
                    <View className="px-5 mb-3">
                        <Text className="text-ink text-base font-outfit-semibold">{msg('Antrenman geçmişi')}</Text>
                        <Pressable
                            accessibilityRole="link"
                            onPress={() => router.push('/analyse/dumbbell')}
                            style={{ minHeight: 48, justifyContent: 'center' }}
                        >
                            <Text className="text-brand text-sm">{msg('Eski dambıl kayıtlarını incele →')}</Text>
                        </Pressable>
                        {progressLabel(week) ? (
                            <Text className="text-muted text-sm mt-2">{msg('Son 7 gün ·')} {progressLabel(week)}</Text>
                        ) : null}
                    </View>

                    {/* ── SESSION CARDS ───────────────────────── */}
                    <View className="px-4">
                        {history.slice(0, visibleCount).map((session) => {
                            const isExpanded = expanded[session.id] ?? false;
                            const highRpe = (session.averageRPE ?? 0) > 8;

                            return (
                                <Pressable
                                    key={session.id}
                                    accessibilityRole="button"
                                    accessibilityState={{ expanded: isExpanded }}
                                    onPress={() => toggleExpand(session.id)}
                                    className="mb-3 active:opacity-90"
                                >
                                    <View style={styles.card} className="flex-row overflow-hidden">
                                        <View className={`w-1.5 ${highRpe ? 'bg-red-500' : 'bg-brand'}`} />
                                        <View className="flex-1 p-4">
                                            <View className="flex-row items-center justify-between mb-1">
                                                <Text className="text-muted text-xs">
                                                    {formatDate(session.startTime)}
                                                </Text>
                                                <View className="bg-tint rounded-full px-2.5 py-0.5">
                                                    <Text className="text-brand text-xs font-outfit-semibold">
                                                        {countLabel(session.logs.length, 'hareket')}
                                                    </Text>
                                                </View>
                                            </View>
                                            <Text className="text-ink text-lg font-outfit-bold mb-2">
                                                {session.name}
                                            </Text>
                                            {progressLabel([session]) ? (
                                                <Text className="text-brand text-sm mb-2">
                                                    {progressLabel([session])}
                                                </Text>
                                            ) : null}
                                            <View className="flex-row items-center gap-4">
                                                <View className="flex-row items-center gap-1">
                                                    <Ionicons
                                                        name="barbell-outline"
                                                        size={14}
                                                        color={Colors.muted}
                                                    />
                                                    <Text className="text-muted text-xs">
                                                        {activitySummary(session, unit)}
                                                    </Text>
                                                </View>
                                                <View className="flex-row items-center gap-1">
                                                    <Ionicons
                                                        name="speedometer-outline"
                                                        size={14}
                                                        color={Colors.muted}
                                                    />
                                                    <Text className="text-muted text-xs">
                                                        RPE {session.averageRPE ?? '-'}
                                                    </Text>
                                                </View>
                                                <View className="flex-row items-center gap-1">
                                                    <Ionicons
                                                        name="time-outline"
                                                        size={14}
                                                        color={Colors.muted}
                                                    />
                                                    <Text className="text-muted text-xs">
                                                        {clock(
                                                            Math.round(
                                                                activityMetrics(
                                                                    session,
                                                                    Math.max(
                                                                        0,
                                                                        Date.parse(
                                                                            session.endTime ??
                                                                                session.startTime,
                                                                        ) - Date.parse(session.startTime),
                                                                    ) / 1000,
                                                                    unit,
                                                                ).duration,
                                                            ),
                                                        )}
                                                    </Text>
                                                </View>
                                            </View>

                                            {isExpanded && (
                                                <View className="mt-4 border-t border-line pt-3">
                                                    {session.logs.map((log) => (
                                                        <View key={log.id} className="mb-4">
                                                            <Text className="text-brand font-outfit-bold text-base mb-2">
                                                                {exerciseMap.get(log.exerciseId)?.name ??
                                                                    log.exerciseId}
                                                            </Text>
                                                            {log.target && (
                                                                <Text className="text-muted text-xs mb-2">
                                                                    {targetSummary(log, unit)}
                                                                </Text>
                                                            )}
                                                            <View className="flex-row mb-1 px-1">
                                                                <Text className="text-muted text-xs font-outfit-semibold w-10">
                                                                    SET
                                                                </Text>
                                                                <Text className="text-muted text-xs font-outfit-semibold flex-1 text-center">
                                                                    {msg('ÖLÇÜM')}
                                                                </Text>
                                                                <Text className="text-muted text-xs font-outfit-semibold w-12 text-center">
                                                                    RPE
                                                                </Text>
                                                            </View>
                                                            {log.sets.map((s) => {
                                                                const isHot = (s.rpe ?? 0) > 8.5;
                                                                return (
                                                                    <View
                                                                        key={s.id}
                                                                        className={`flex-row items-center py-1.5 px-1 ${isHot ? 'bg-red-500/10 rounded-lg' : ''}`}
                                                                    >
                                                                        <Text className="text-muted w-10 text-sm">
                                                                            {s.setNumber}
                                                                        </Text>
                                                                        <Text className="text-ink flex-1 text-center text-sm">
                                                                            {measurementSummary(s, unit)}
                                                                        </Text>
                                                                        <Text
                                                                            className={`w-12 text-center text-sm font-outfit-semibold ${getRpeTextClass(s.rpe)}`}
                                                                        >
                                                                            {s.rpe ?? '-'}
                                                                        </Text>
                                                                    </View>
                                                                );
                                                            })}
                                                        </View>
                                                    ))}
                                                </View>
                                            )}
                                            {isExpanded && (
                                                <View className="mt-4 flex-row gap-3">
                                                    <Pressable
                                                        onPress={() =>
                                                            router.push(`/workout/${session.id}` as never)
                                                        }
                                                        className="flex-1 border border-brand rounded-full py-2.5 items-center flex-row justify-center active:opacity-70"
                                                    >
                                                        <Text className="text-brand font-outfit-bold text-sm mr-2">
                                                            {msg('Ayrıntılar')}
                                                        </Text>
                                                        <Ionicons
                                                            name="arrow-forward"
                                                            size={14}
                                                            color={Colors.brand}
                                                        />
                                                    </Pressable>
                                                    <Pressable
                                                        onPress={() => handleDelete(session)}
                                                        className="border border-red-500/40 rounded-full px-4 py-2.5 items-center justify-center active:opacity-70"
                                                    >
                                                        <Ionicons
                                                            name="trash-outline"
                                                            size={16}
                                                            color={Colors.negative}
                                                        />
                                                    </Pressable>
                                                </View>
                                            )}
                                        </View>
                                        <View className="justify-center pr-3">
                                            <Ionicons
                                                name={isExpanded ? 'chevron-down' : 'chevron-forward'}
                                                size={18}
                                                color={Colors.muted}
                                            />
                                        </View>
                                    </View>
                                </Pressable>
                            );
                        })}

                        {visibleCount < history.length && (
                            <Pressable
                                onPress={() => setVisibleCount((c) => c + PAGE_SIZE)}
                                className="mb-3 py-3 items-center flex-row justify-center gap-2 active:opacity-70"
                            >
                                <Text className="text-brand font-outfit-semibold text-sm">
                                    {msg('Daha eski kayıtları göster')}
                                </Text>
                                <Ionicons name="chevron-down" size={14} color={Colors.brand} />
                            </Pressable>
                        )}
                        {visibleCount > INITIAL_HISTORY_COUNT && (
                            <Pressable
                                onPress={() => setVisibleCount(INITIAL_HISTORY_COUNT)}
                                className="mb-3 py-3 items-center flex-row justify-center gap-2 active:opacity-70"
                            >
                                <Text className="text-muted font-outfit-semibold text-sm">{msg('Daha az göster')}</Text>
                                <Ionicons name="chevron-up" size={14} color={Colors.muted} />
                            </Pressable>
                        )}
                    </View>
                </ScrollView>
            </SafeAreaView>
        </View>
    );
}

const styles = StyleSheet.create({
    root: {
        flex: 1,
        backgroundColor: Colors.canvas,
    },
    card: {
        backgroundColor: Colors.surface,
        borderWidth: 1,
        borderColor: Colors.line,
        borderRadius: 16,
    },
    statCard: {
        backgroundColor: Colors.surface,
        borderWidth: 1,
        borderColor: Colors.line,
        borderRadius: 16,
    },
    statIcon: {
        width: 38,
        height: 38,
        borderRadius: 19,
        backgroundColor: 'rgba(64,83,223,0.12)',
        alignItems: 'center',
        justifyContent: 'center',
    },
});
