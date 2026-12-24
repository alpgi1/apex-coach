import { msg } from '../../src/i18n/language';
import { useUserStore } from '../../src/store/userStore';
import { Colors } from '../../src/constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import VolumeBarChart from '../../src/components/charts/VolumeBarChart';
import AnimatedBackground from '../../src/components/layout/AnimatedBackground';
import { computeWeeklyVolume } from '../../src/services/analytics/computeAnalytics';
import { getWorkoutTotals } from '../../src/services/storage/workoutStorage';
import { WorkoutSession } from '../../src/types/workout.types';
import { formatVolume } from '../../src/utils/formatters';

export default function VolumeScreen() {
    const unit = useUserStore((s) => s.weightUnit);
    const label = unit === 'KG' ? 'kg' : 'lb';
    const router = useRouter();
    const [history, setHistory] = useState<Pick<WorkoutSession, 'volumeKg' | 'startTime'>[]>([]);
    const [error, setError] = useState(false);
    const [retry, setRetry] = useState(0);
    const [isLoading, setIsLoading] = useState(true);

    useFocusEffect(
        useCallback(() => {
            let cancelled = false;
            setIsLoading(true);
            setError(false);
            getWorkoutTotals()
                .then((data) => {
                    if (!cancelled) {
                        setHistory(data);
                        setIsLoading(false);
                    }
                })
                .catch(() => {
                    if (!cancelled) {
                        setError(true);
                        setIsLoading(false);
                    }
                });
            return () => {
                cancelled = true;
            };
        }, [retry]),
    );

    const weeklyVolume = useMemo(
        () =>
            computeWeeklyVolume(history, 8).map((row) => ({
                ...row,
                value: unit === 'KG' ? row.value : Math.round(row.value / 0.45359237),
            })),
        [history, unit],
    );

    const stats = useMemo(() => {
        const nonZero = weeklyVolume.filter((w) => w.value > 0);
        const thisWeek = weeklyVolume[weeklyVolume.length - 1]?.value ?? 0;
        const prevWeek = weeklyVolume[weeklyVolume.length - 2]?.value ?? 0;
        const bestWeek = Math.max(...weeklyVolume.map((w) => w.value), 0);
        const total8w = weeklyVolume.reduce((acc, w) => acc + w.value, 0);
        const avg = nonZero.length > 0 ? Math.round(total8w / nonZero.length) : 0;
        const change = prevWeek > 0 ? Math.round(((thisWeek - prevWeek) / prevWeek) * 100) : null;
        return { thisWeek, bestWeek, total8w, avg, change };
    }, [weeklyVolume]);

    return (
        <View style={{ flex: 1, backgroundColor: Colors.canvas }}>
            <AnimatedBackground />
            <SafeAreaView edges={['top']} style={{ flex: 1 }}>
                <View className="flex-row items-center px-4 pt-3 pb-4">
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={msg('Geri dön')}
                        hitSlop={6}
                        onPress={() => router.back()}
                        className="w-10 h-10 items-center justify-center rounded-full bg-surface active:opacity-70 mr-3"
                    >
                        <Ionicons name="chevron-back" size={20} color={Colors.ink} />
                    </Pressable>
                    <Text className="text-ink text-xl font-outfit-bold">{msg('Haftalık hacim')}</Text>
                </View>

                <ScrollView
                    className="flex-1"
                    contentContainerStyle={{ paddingBottom: 40 }}
                    showsVerticalScrollIndicator={false}
                >
                    <View className="px-4">
                        <Text className="text-muted text-sm mb-4">{msg('Son 8 haftada toplam hacim (')}{label})</Text>
                        {error ? (
                            <Pressable
                                accessibilityRole="button"
                                className="p-4"
                                onPress={() => setRetry((x) => x + 1)}
                            >
                                <Text className="text-brand">{msg('Veri okunamadı · Tekrar dene')}</Text>
                            </Pressable>
                        ) : isLoading ? (
                            <ActivityIndicator color={Colors.brand} />
                        ) : (
                            <>
                                <View className="rounded-2xl border border-line bg-surface p-4 mb-4">
                                    <VolumeBarChart data={weeklyVolume} />
                                </View>

                                {/* Stats grid */}
                                <View className="flex-row gap-3 mb-3">
                                    <View className="flex-1 rounded-2xl border border-line bg-surface p-4">
                                        <Text className="text-muted text-xs font-outfit-semibold uppercase tracking-wider mb-1">
                                            {msg('Bu hafta')}
                                        </Text>
                                        <Text className="text-ink text-xl font-outfit-bold">
                                            {formatVolume(stats.thisWeek)}
                                            <Text className="text-muted text-sm font-outfit"> {label}</Text>
                                        </Text>
                                        {stats.change !== null && (
                                            <View className="flex-row items-center mt-1 gap-1">
                                                <Ionicons
                                                    name={stats.change >= 0 ? 'trending-up' : 'trending-down'}
                                                    size={12}
                                                    color={
                                                        stats.change >= 0 ? Colors.positive : Colors.negative
                                                    }
                                                />
                                                <Text
                                                    className={`text-xs font-outfit-semibold ${stats.change >= 0 ? 'text-positive' : 'text-negative'}`}
                                                >
                                                    {stats.change >= 0 ? '+' : ''}
                                                    {stats.change}{msg('% geçen haftaya göre')}
                                                </Text>
                                            </View>
                                        )}
                                    </View>
                                    <View className="flex-1 rounded-2xl border border-line bg-surface p-4">
                                        <Text className="text-muted text-xs font-outfit-semibold uppercase tracking-wider mb-1">
                                            {msg('En yüksek hafta')}
                                        </Text>
                                        <Text className="text-ink text-xl font-outfit-bold">
                                            {formatVolume(stats.bestWeek)}
                                            <Text className="text-muted text-sm font-outfit"> {label}</Text>
                                        </Text>
                                        <Text className="text-muted text-xs mt-1">{msg('Son 8 hafta')}</Text>
                                    </View>
                                </View>
                                <View className="flex-row gap-3">
                                    <View className="flex-1 rounded-2xl border border-line bg-surface p-4">
                                        <Text className="text-muted text-xs font-outfit-semibold uppercase tracking-wider mb-1">
                                            {msg('8 hafta toplamı')}
                                        </Text>
                                        <Text className="text-ink text-xl font-outfit-bold">
                                            {formatVolume(stats.total8w)}
                                            <Text className="text-muted text-sm font-outfit"> {label}</Text>
                                        </Text>
                                    </View>
                                    <View className="flex-1 rounded-2xl border border-line bg-surface p-4">
                                        <Text className="text-muted text-xs font-outfit-semibold uppercase tracking-wider mb-1">
                                            {msg('Aktif hafta ort.')}
                                        </Text>
                                        <Text className="text-ink text-xl font-outfit-bold">
                                            {formatVolume(stats.avg)}
                                            <Text className="text-muted text-sm font-outfit"> {label}</Text>
                                        </Text>
                                        <Text className="text-muted text-xs mt-1">{msg('Yalnızca aktif haftalar')}</Text>
                                    </View>
                                </View>
                            </>
                        )}
                    </View>
                </ScrollView>
            </SafeAreaView>
        </View>
    );
}
