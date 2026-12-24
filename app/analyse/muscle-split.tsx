import { msg } from '../../src/i18n/language';
import { muscleName } from '../../src/constants/catalogText';
import { useUserStore } from '../../src/store/userStore';
import { Colors } from '../../src/constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import SpiderChart from '../../src/components/charts/SpiderChart';
import AnimatedBackground from '../../src/components/layout/AnimatedBackground';
import { muscleDistribution } from '../../src/services/analytics/computeAnalytics';
import { getAllExercises } from '../../src/services/storage/exerciseStorage';
import { getExerciseTotals } from '../../src/services/storage/workoutStorage';
import { ExerciseMetadata } from '../../src/types/exercise.types';
import type { ExerciseTotals } from '../../src/services/analytics/computeAnalytics';
import { formatVolume } from '../../src/utils/formatters';

export default function MuscleSplitScreen() {
    const unit = useUserStore((s) => s.weightUnit);
    const [mode, setMode] = useState<'sets' | 'volume'>('sets');
    const label = mode === 'sets' ? msg('set') : unit === 'KG' ? 'kg' : 'lb';
    const router = useRouter();
    const [history, setHistory] = useState<ExerciseTotals[]>([]);
    const [exerciseMap, setExerciseMap] = useState<Map<string, ExerciseMetadata>>(new Map());
    const [error, setError] = useState(false);
    const [retry, setRetry] = useState(0);
    const [isLoading, setIsLoading] = useState(true);

    useFocusEffect(
        useCallback(() => {
            let cancelled = false;
            setIsLoading(true);
            setError(false);
            Promise.all([getExerciseTotals(), getAllExercises()])
                .then(([sessions, exercises]) => {
                    if (!cancelled) {
                        setHistory(sessions);
                        setExerciseMap(new Map(exercises.map((e) => [e.id, e])));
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

    const { points: muscleGroupSplit, secondary } = useMemo(
        () => muscleDistribution(history, exerciseMap, mode),
        [history, exerciseMap, mode],
    );

    const ranked = useMemo(() => {
        const total = muscleGroupSplit.reduce((acc, g) => acc + g.value, 0);
        return [...muscleGroupSplit]
            .sort((a, b) => b.value - a.value)
            .map((g) => ({ ...g, pct: total > 0 ? Math.round((g.value / total) * 100) : 0 }));
    }, [muscleGroupSplit]);

    const totalVolume = ranked.reduce((acc, g) => acc + g.value, 0);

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
                    <Text className="text-ink text-xl font-outfit-bold">{msg('Kas dağılımı')}</Text>
                </View>

                <ScrollView
                    className="flex-1"
                    contentContainerStyle={{ paddingBottom: 40 }}
                    showsVerticalScrollIndicator={false}
                >
                    <View className="px-4">
                        <View className="flex-row gap-2 mb-3">
                            {(['sets', 'volume'] as const).map((key) => (
                                <Pressable
                                    accessibilityRole="button"
                                    accessibilityState={{ selected: key === mode }}
                                    className="flex-1 rounded-xl items-center justify-center p-3"
                                    style={{
                                        minHeight: 48,
                                        backgroundColor: key === mode ? Colors.brand : Colors.surface,
                                    }}
                                    key={key}
                                    onPress={() => setMode(key)}
                                >
                                    <Text style={{ color: key === mode ? Colors.canvas : Colors.ink }}>
                                        {key === 'sets' ? msg('Set sayısı') : msg('Dış yük hacmi')}
                                    </Text>
                                </Pressable>
                            ))}
                        </View>
                        <Text className="text-muted text-sm mb-4">
                            {msg('Tüm geçmiş · Çalışma ve düşürme setleri. Her set yalnızca birincil kas grubuna yazılır.')}
                        </Text>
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
                                <View className="rounded-2xl border border-line bg-surface p-4 items-center mb-4">
                                    <SpiderChart data={muscleGroupSplit} />
                                </View>

                                {/* Ranked breakdown */}
                                <Text className="text-muted text-xs font-outfit-semibold uppercase tracking-wider mb-3 px-1">
                                    {msg('Birincil kas grupları')}
                                </Text>
                                <View className="rounded-2xl border border-line bg-surface overflow-hidden">
                                    {ranked.map((g, idx) => (
                                        <View
                                            key={g.group}
                                            className={`px-4 py-3.5 ${idx < ranked.length - 1 ? 'border-b border-line' : ''}`}
                                        >
                                            <View className="flex-row items-center justify-between mb-2">
                                                <View className="flex-row items-center gap-2">
                                                    {idx === 0 && totalVolume > 0 && (
                                                        <View className="bg-tint rounded-full px-2 py-0.5 mr-1">
                                                            <Text className="text-brand text-[10px] font-outfit-semibold">
                                                                {msg('En çok')}
                                                            </Text>
                                                        </View>
                                                    )}
                                                    <Text className="text-ink font-outfit-semibold text-sm">
                                                        {g.label}
                                                    </Text>
                                                </View>
                                                <View className="flex-row items-center gap-2">
                                                    <Text className="text-muted text-xs">
                                                        {formatVolume(
                                                            mode === 'sets' || unit === 'KG'
                                                                ? g.value
                                                                : g.value / 0.45359237,
                                                        )}{' '}
                                                        {label}
                                                    </Text>
                                                    <Text className="text-brand text-xs font-outfit-semibold w-9 text-right">
                                                        {g.pct}%
                                                    </Text>
                                                </View>
                                            </View>
                                            {/* Progress bar */}
                                            <View className="h-1.5 rounded-full bg-surface">
                                                <View
                                                    style={{
                                                        width: `${g.pct}%`,
                                                        backgroundColor:
                                                            idx === 0
                                                                ? Colors.brand
                                                                : Colors.brand +
                                                                  (idx === 1 ? 'CC' : idx === 2 ? '99' : '55'),
                                                    }}
                                                    className="h-1.5 rounded-full"
                                                />
                                            </View>
                                        </View>
                                    ))}
                                </View>
                                <Text className="text-ink font-outfit-semibold mt-4 mb-2">{msg('İkincil kaslar')}</Text>
                                <Text className="text-muted text-sm">
                                    {secondary.length
                                        ? secondary.map(muscleName).join(' · ')
                                        : msg('Bu seçim için ek kas bilgisi yok.')}
                                </Text>
                            </>
                        )}
                    </View>
                </ScrollView>
            </SafeAreaView>
        </View>
    );
}
