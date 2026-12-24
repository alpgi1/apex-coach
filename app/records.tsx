import { msg } from '../src/i18n/language';
import { Colors } from '../src/constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Pressable } from 'react-native';
import { getAllExercises } from '../src/services/storage/exerciseStorage';
import { getWorkoutHistory } from '../src/services/storage/workoutStorage';
import { scanRecords, BestAttempt } from '../src/services/analytics/records';
import { measurementSummary, displayLoad } from '../src/utils/setEntry';
import { useUserStore } from '../src/store/userStore';
import { formatDateMedium } from '../src/utils/formatters';
import { useWorkoutStore } from '../src/store/workoutStore';

export default function RecordsScreen() {
    const unit = useUserStore((s) => s.weightUnit);
    const revision = useWorkoutStore((s) => s.historyRevision);
    const [error, setError] = useState(false);
    const [retry, setRetry] = useState(0);
    const [records, setRecords] = useState<(BestAttempt & { name: string })[]>([]);
    const [isLoading, setIsLoading] = useState<boolean>(true);
    const router = useRouter();

    useFocusEffect(
        useCallback(() => {
            let active = true;
            const load = async () => {
                try {
                    setIsLoading(true);
                    setError(false);
                    const [history, exercises] = await Promise.all([
                        scanRecords(getWorkoutHistory, () => active),
                        getAllExercises(),
                    ]);

                    if (!active) return;
                    const exerciseMap = new Map(exercises.map((e) => [e.id, e]));
                    setRecords(
                        history.map((r) => ({
                            ...r,
                            name: exerciseMap.get(r.exerciseId)?.name ?? msg('Hareket'),
                        })),
                    );
                } catch (err) {
                    if (active) setError(true);
                } finally {
                    if (active) setIsLoading(false);
                }
            };
            load();
            return () => {
                active = false;
            };
        }, [revision, retry]),
    );

    /* ══════════════════════ loading state ══════════════════════ */
    if (isLoading) {
        return (
            <SafeAreaView className="flex-1 bg-surface justify-center items-center">
                <ActivityIndicator size="large" color={Colors.brand} />
            </SafeAreaView>
        );
    }

    /* ═══════════════════════════ ui ════════════════════════════ */
    return (
        <SafeAreaView className="flex-1 bg-surface">
            {/* ── SECTION 1 — HEADER ────────────────────────── */}
            <View className="flex-row items-center px-4 pt-3 pb-2">
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={msg('Geri dön')}
                    hitSlop={6}
                    onPress={() => router.back()}
                    className="w-10 h-10 items-center justify-center rounded-full bg-soft active:opacity-70 mr-3"
                >
                    <Ionicons name="chevron-back" size={22} color={Colors.ink} />
                </Pressable>
                <Text className="text-ink text-3xl font-bold">{msg('Rekorlar')}</Text>
            </View>

            {/* ── SECTION 2 — PR CARDS / SECTION 3 — EMPTY ─── */}
            {error ? (
                <Pressable accessibilityRole="button" onPress={() => setRetry((n) => n + 1)} className="p-4">
                    <Text className="text-brand">{msg('Rekorlar yüklenemedi · Tekrar dene')}</Text>
                </Pressable>
            ) : records.length === 0 ? (
                <View className="flex-1 justify-center items-center px-6">
                    <Ionicons name="trophy-outline" size={64} color={Colors.muted} />
                    <Text className="text-ink text-xl font-bold mt-4">{msg('Henüz rekor yok')}</Text>
                    <Text className="text-muted text-sm mt-2 text-center">
                        {msg('Tamamlanan çalışma setleri burada görünür.')}
                    </Text>
                </View>
            ) : (
                <ScrollView
                    className="flex-1"
                    contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 40 }}
                    showsVerticalScrollIndicator={false}
                >
                    {records.map((record) => (
                        <Pressable
                            key={record.exerciseId + record.category + record.set.id}
                            accessibilityRole="button"
                            onPress={() =>
                                router.push({
                                    pathname: '/workout/[sessionId]',
                                    params: { sessionId: record.sessionId, setId: record.set.id },
                                })
                            }
                            className="bg-soft rounded-2xl p-4 mb-3"
                        >
                            <Text className="text-brand text-xs font-outfit-bold">
                                {record.category}
                                {record.category === msg('Tahmini 1 TM')
                                    ? ' · ' +
                                      displayLoad(record.score, unit, 1) +
                                      (unit === 'KG' ? ' kg' : ' lb')
                                    : ''}
                            </Text>
                            <Text className="text-ink text-lg font-outfit-semibold my-1">
                                {record.name}
                                {record.station ? ' · ' + record.station : ''}
                            </Text>
                            <Text className="text-ink">{measurementSummary(record.set, unit)}</Text>
                            <Text className="text-muted text-xs mt-3">
                                {formatDateMedium(record.date)} · {msg('$0. set', record.set.setNumber)} ›
                            </Text>
                        </Pressable>
                    ))}
                </ScrollView>
            )}
        </SafeAreaView>
    );
}
