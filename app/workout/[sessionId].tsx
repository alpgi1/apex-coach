import { msg } from '../../src/i18n/language';
import { progressLabel } from '../../src/services/analytics/computeAnalytics';
import {
    targetSummary,
    activityMetrics,
    activitySummary,
    measurementSummary,
    clock,
} from '../../src/utils/setEntry';
import { useUserStore } from '../../src/store/userStore';
import { exerciseCover } from '../../src/constants/photos';
import { Colors } from '../../src/constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Image, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { getExerciseById } from '../../src/services/storage/exerciseStorage';
import { getWorkoutSessionById } from '../../src/services/storage/workoutStorage';
import { WorkoutSession } from '../../src/types/workout.types';
import { formatDateLong, formatDuration, formatVolume, getRpeTextClass } from '../../src/utils/formatters';

const countTotalSets = (session: WorkoutSession): number =>
    session.logs.reduce((sum, log) => sum + log.sets.length, 0);

/* ────────────────────── stat box component ────────────────────── */

interface StatBoxProps {
    icon: keyof typeof Ionicons.glyphMap;
    label: string;
    value: string;
}

function StatBox({ icon, label, value }: StatBoxProps) {
    return (
        <View className="flex-1 items-center">
            <Ionicons name={icon} size={18} color={Colors.brand} />
            <Text className="text-ink text-lg font-bold mt-1">{value}</Text>
            <Text className="text-muted text-xs mt-0.5">{label}</Text>
        </View>
    );
}

/* ──────────────────────── main screen ─────────────────────────── */

export default function SessionDetailScreen() {
    const unit = useUserStore((s) => s.weightUnit);
    const { sessionId, setId } = useLocalSearchParams<{ sessionId: string; setId?: string }>();
    const router = useRouter();

    const [session, setSession] = useState<WorkoutSession | null>(null);
    const [isLoading, setIsLoading] = useState<boolean>(true);
    const [exerciseNames, setExerciseNames] = useState<Record<string, string>>({});

    /* ── load session + exercise names ───────────────────────── */
    useEffect(() => {
        if (!sessionId) return;
        let cancelled = false;

        const load = async () => {
            setIsLoading(true);
            try {
                const data = await getWorkoutSessionById(sessionId);
                if (cancelled) return;

                setSession(data);

                if (data) {
                    const uniqueIds = [
                        ...new Set([...data.logs, ...(data.skipped ?? [])].map((l) => l.exerciseId)),
                    ];
                    const resolved = await Promise.all(
                        uniqueIds.map(async (id) => {
                            try {
                                const ex = await getExerciseById(id);
                                return [id, ex?.name ?? id] as const;
                            } catch {
                                return [id, id] as const;
                            }
                        }),
                    );
                    if (!cancelled) {
                        setExerciseNames(Object.fromEntries(resolved));
                    }
                }
            } catch (error) {
                console.error('Failed to load session:', error);
            } finally {
                if (!cancelled) setIsLoading(false);
            }
        };

        load();
        return () => {
            cancelled = true;
        };
    }, [sessionId]);

    /* ═══════════════════ LOADING STATE ═══════════════════════ */
    if (isLoading) {
        return (
            <SafeAreaView className="flex-1 bg-surface justify-center items-center">
                <ActivityIndicator size="large" color={Colors.brand} />
                <Text className="text-muted text-sm mt-3">{msg('Antrenman yükleniyor…')}</Text>
            </SafeAreaView>
        );
    }

    /* ═══════════════════ NOT FOUND STATE ═════════════════════ */
    if (!session) {
        return (
            <SafeAreaView className="flex-1 bg-surface justify-center items-center px-6">
                <Ionicons name="alert-circle-outline" size={64} color={Colors.muted} />
                <Text className="text-ink text-xl font-bold mt-4 text-center">{msg('Antrenman bulunamadı')}</Text>
                <Pressable
                    onPress={() => router.back()}
                    className="mt-6 bg-brand rounded-full px-8 py-3 active:opacity-80"
                >
                    <Text className="text-white font-bold text-base">{msg('Geri dön')}</Text>
                </Pressable>
            </SafeAreaView>
        );
    }

    /* ═══════════════════ SESSION DETAIL ══════════════════════ */
    return (
        <SafeAreaView className="flex-1 bg-surface">
            {/* ── SECTION 1 — HEADER ────────────────────────── */}
            <View className="flex-row items-center justify-between px-4 py-3">
                <Pressable
                    onPress={() => router.back()}
                    className="w-10 h-10 items-center justify-center rounded-full bg-soft active:opacity-70"
                >
                    <Ionicons name="chevron-back" size={22} color={Colors.ink} />
                </Pressable>

                <Text className="text-ink text-lg font-bold flex-1 text-center mx-3" numberOfLines={1}>
                    {session.name}
                </Text>

                {/* Empty view for balance */}
                <View className="w-10 h-10" />
            </View>

            <ScrollView
                className="flex-1"
                contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 32 }}
                showsVerticalScrollIndicator={false}
            >
                {/* ── SECTION 2 — SESSION STATS CARD ────────── */}
                <View className="bg-soft rounded-2xl p-5 mb-4">
                    {/* Date + duration row */}
                    <View className="flex-row items-center justify-between mb-4">
                        <View className="flex-row items-center gap-1.5">
                            <Ionicons name="calendar-outline" size={14} color={Colors.muted} />
                            <Text className="text-muted text-sm">{formatDateLong(session.startTime)}</Text>
                        </View>
                        <View className="flex-row items-center gap-1.5">
                            <Ionicons name="time-outline" size={14} color={Colors.muted} />
                            <Text className="text-muted text-sm">
                                {clock(
                                    Math.round(
                                        activityMetrics(
                                            session,
                                            Math.max(
                                                0,
                                                Date.parse(session.endTime ?? session.startTime) -
                                                    Date.parse(session.startTime),
                                            ) / 1000,
                                            unit,
                                        ).duration,
                                    ),
                                )}
                            </Text>
                        </View>
                    </View>

                    {/* Stats row */}
                    <View className="flex-row">
                        <StatBox
                            icon="barbell-outline"
                            label={msg('Çalışma')}
                            value={activitySummary(session, unit)}
                        />
                        <View className="w-px bg-line" />
                        <StatBox
                            icon="speedometer-outline"
                            label={msg('Ort. RPE')}
                            value={session.averageRPE !== null ? String(session.averageRPE) : '-'}
                        />
                        <View className="w-px bg-line" />
                        <StatBox
                            icon="layers-outline"
                            label={msg('Toplam set')}
                            value={String(countTotalSets(session))}
                        />
                    </View>
                </View>

                {/* ── SECTION 3 — EXERCISE LIST ─────────────── */}
                {progressLabel([session]) ? (
                    <Text className="text-brand mb-2">{progressLabel([session])}</Text>
                ) : null}
                {session.skipped?.map((t, i) => (
                    <View key={t.id ?? i} className="rounded-xl bg-surface p-3 mb-2">
                        <Text className="text-ink">
                            {exerciseNames[t.exerciseId] ?? msg('Arşivlenmiş hareket')} · {t.targetSets} {msg('set atlandı')}
                        </Text>
                        <Text className="text-muted mt-1">{t.skipReason || msg('Neden girilmedi')}</Text>
                    </View>
                ))}
                {session.logs.map((log) => (
                    <View key={log.id} className="bg-soft rounded-2xl p-4 mb-3">
                        {/* Exercise name */}
                        <View className="flex-row items-center mb-3 gap-3">
                            <Image
                                source={exerciseCover(exerciseNames[log.exerciseId] ?? '')}
                                style={{ width: 50, height: 50, borderRadius: 14 }}
                            />
                            <Text className="text-ink font-outfit-semibold text-base flex-1">
                                {exerciseNames[log.exerciseId] ?? msg('Hareket')}
                            </Text>
                        </View>

                        {log.station ? <Text className="text-muted text-sm mb-2">{log.station}</Text> : null}
                        {log.target && (
                            <Text className="text-muted text-xs mb-2">{targetSummary(log, unit)}</Text>
                        )}
                        {/* Set table header */}
                        <View className="flex-row mb-1.5 px-1">
                            <Text className="text-muted text-xs font-semibold w-10">SET</Text>
                            <Text className="text-muted text-xs font-semibold flex-1 text-center">{msg('ÖLÇÜM')}</Text>
                            <Text className="text-muted text-xs font-semibold w-12 text-center">RPE</Text>
                        </View>

                        {/* Set rows */}
                        {log.sets.map((s) => {
                            const isHot = (s.rpe ?? 0) > 8.5;
                            return (
                                <View
                                    key={s.id}
                                    style={
                                        s.id === setId
                                            ? { borderWidth: 1, borderColor: Colors.brand, borderRadius: 8 }
                                            : undefined
                                    }
                                    className={`flex-row items-center py-2 px-1 ${
                                        isHot ? 'bg-red-500/10 rounded-lg' : ''
                                    }`}
                                >
                                    <Text className="text-muted w-10 text-sm">{s.setNumber}</Text>
                                    <Text className="text-ink flex-1 text-center text-sm">
                                        {measurementSummary(s, unit)}
                                    </Text>
                                    <Text
                                        className={`w-12 text-center text-sm font-semibold ${getRpeTextClass(
                                            s.rpe,
                                        )}`}
                                    >
                                        {s.rpe ?? '-'}
                                    </Text>
                                </View>
                            );
                        })}

                        {/* Notes if any */}
                        {log.notes && (
                            <View className="mt-3 pt-2 border-t border-line flex-row items-start gap-2">
                                <Ionicons
                                    name="document-text-outline"
                                    size={14}
                                    color={Colors.muted}
                                    style={{ marginTop: 2 }}
                                />
                                <Text className="text-muted text-sm flex-1">{log.notes}</Text>
                            </View>
                        )}
                    </View>
                ))}
            </ScrollView>
        </SafeAreaView>
    );
}
