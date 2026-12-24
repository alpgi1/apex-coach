import { msg } from '../../src/i18n/language';
import ShortPlan from '../../src/components/ShortPlan';
import { PlanTargets, Targets, readTargets } from '../../src/components/workout/PlanTargets';
import { useUserStore } from '../../src/store/userStore';
import { Colors } from '../../src/constants/theme';
import { Ionicons } from '@expo/vector-icons';
import * as Crypto from 'expo-crypto';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, Text, TextInput, View, Image } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import ExercisePickerModal from '../../src/components/workout/ExercisePickerModal';
import { deleteTemplate, getTemplateById, updateTemplate } from '../../src/services/storage/templateStorage';
import { getExerciseById } from '../../src/services/storage/exerciseStorage';
import { ExerciseMetadata, MuscleGroup } from '../../src/types/exercise.types';
import { TemplateExercise, WorkoutTemplate } from '../../src/types/workout.types';

/* ─────────────────────────── types ─────────────────────────── */

interface ExerciseEntry {
    templateExercise: TemplateExercise;
    exerciseMeta: ExerciseMetadata;
}

/* ─────────────────────────── helpers ───────────────────────── */

const formatLabel = (raw: string): string =>
    raw
        .replace(/_/g, ' ')
        .toLowerCase()
        .replace(/\b\w/g, (c) => c.toUpperCase());

/* ─────────────────────────── screen ────────────────────────── */

export default function TemplateDetailScreen() {
    const router = useRouter();
    const { templateId } = useLocalSearchParams<{ templateId: string }>();

    const [retry, setRetry] = useState(0);
    const [template, setTemplate] = useState<WorkoutTemplate | null>(null);
    const [templateName, setTemplateName] = useState<string>('');
    const [description, setDescription] = useState<string>('');
    const [exercises, setExercises] = useState<ExerciseEntry[]>([]);
    const [isLoading, setIsLoading] = useState<boolean>(true);
    const [hasChanges, setHasChanges] = useState<boolean>(false);
    const [isPickerVisible, setIsPickerVisible] = useState<boolean>(false);

    /* ── load template on mount ──────────────────────────────── */
    useEffect(() => {
        const load = async () => {
            if (!templateId) return;
            try {
                const loaded = await getTemplateById(templateId);
                if (!loaded) throw Error(msg('Plan bulunamadı'));

                setTemplate(loaded);
                setTemplateName(loaded.name);
                setDescription(loaded.description ?? '');

                const entries = await Promise.all(
                    loaded.exercises.map(async (te) => {
                        const meta = await getExerciseById(te.exerciseId);
                        return meta ? { templateExercise: te, exerciseMeta: meta } : null;
                    }),
                );
                if (entries.some((e) => !e)) throw Error(msg('Hareket bulunamadı'));
                setExercises(entries.filter((e): e is ExerciseEntry => e !== null));
            } catch (err) {
                setTemplate(null);
            } finally {
                setIsLoading(false);
            }
        };

        load();
    }, [templateId, retry]);

    /* ── mark dirty helpers ──────────────────────────────────── */
    const setNameDirty = (value: string) => {
        setTemplateName(value);
        setHasChanges(true);
    };

    const setDescriptionDirty = (value: string) => {
        setDescription(value);
        setHasChanges(true);
    };

    /* ── exercise handlers ───────────────────────────────────── */
    const handleExerciseSelect = (exercise: ExerciseMetadata) => {
        const templateExercise: TemplateExercise = {
            id: Crypto.randomUUID(),
            exerciseId: exercise.id,
            order: exercises.length,
            targetSets: 3,
            targetRepsMin: exercise.idealRepsMin,
            targetRepsMax: exercise.idealRepsMax,
        };
        setExercises((prev) => [...prev, { templateExercise, exerciseMeta: exercise }]);
        setHasChanges(true);
    };

    const handleRemoveExercise = (id: string) => {
        setExercises((prev) =>
            prev
                .filter((e) => e.templateExercise.id !== id)
                .map((e, idx) => ({
                    ...e,
                    templateExercise: { ...e.templateExercise, order: idx },
                })),
        );
        setHasChanges(true);
    };

    const [drafts, setDrafts] = useState<Targets>({});
    const [unit] = useState(() => useUserStore.getState().weightUnit);
    const [saving, setSaving] = useState(false);

    const handleSave = async () => {
        if (!template || !hasChanges) return;

        if (saving) return;
        setSaving(true);
        try {
            const muscleGroups: MuscleGroup[] = [
                ...new Set(exercises.map((e) => e.exerciseMeta.primaryMuscleGroup)),
            ];

            const updated: WorkoutTemplate = {
                ...template,
                name: templateName.trim(),
                description: description.trim() || undefined,
                exercises: readTargets(exercises, drafts, unit),
                primaryMuscleGroups: muscleGroups,
                updatedAt: new Date().toISOString(),
            };

            await updateTemplate(updated);
            router.back();
        } catch (e) {
            Alert.alert(
                msg('Plan kaydedilemedi'),
                e instanceof Error && e.message.includes(' · ')
                    ? e.message
                    : msg('Hedefleri kontrol edip yeniden dene.'),
            );
            setSaving(false);
        }
    };

    /* ── delete ──────────────────────────────────────────────── */
    const handleDelete = () => {
        Alert.alert(msg('Planı sil'), msg('Bu plan silinecek. Kaydettiğin antrenmanlar korunur.'), [
            { text: msg('Vazgeç'), style: 'cancel' },
            {
                text: msg('Sil'),
                style: 'destructive',
                onPress: async () => {
                    if (!templateId) return;
                    try {
                        await deleteTemplate(templateId, template?.updatedAt);
                        router.back();
                    } catch {
                        Alert.alert(msg('Plan silinemedi. Son sürümü açarak tekrar dene.'));
                    }
                },
            },
        ]);
    };

    const canSave = hasChanges && templateName.trim().length > 0 && exercises.length > 0;

    /* ══════════════════════ loading state ══════════════════════ */
    if (isLoading) {
        return (
            <SafeAreaView className="flex-1 bg-surface justify-center items-center">
                <ActivityIndicator size="large" color={Colors.brand} />
            </SafeAreaView>
        );
    }

    if (!template)
        return (
            <SafeAreaView className="flex-1 items-center justify-center bg-canvas px-5">
                <Text className="text-ink">{msg('Plan veya hareketlerden biri yüklenemedi.')}</Text>
                <Pressable
                    accessibilityRole="button"
                    className="p-4"
                    onPress={() => {
                        setIsLoading(true);
                        setRetry((n) => n + 1);
                    }}
                >
                    <Text className="text-brand">{msg('Tekrar dene')}</Text>
                </Pressable>
                <Pressable accessibilityRole="button" className="p-4" onPress={() => router.back()}>
                    <Text className="text-ink">{msg('Geri dön')}</Text>
                </Pressable>
            </SafeAreaView>
        );
    /* ══════════════════════════ ui ═════════════════════════════ */
    return (
        <SafeAreaView className="flex-1 bg-surface">
            {/* ── SECTION 1 — HEADER ────────────────────────── */}
            <View className="flex-row items-center justify-between px-4 py-3">
                <Pressable
                    accessibilityLabel={msg('Geri dön')}
                    accessibilityRole="button"
                    hitSlop={4}
                    onPress={() => router.back()}
                    className="w-11 h-11 items-center justify-center rounded-full bg-soft active:opacity-70"
                >
                    <Ionicons name="chevron-back" size={22} color={Colors.ink} />
                </Pressable>

                <Text className="text-ink text-lg font-bold" numberOfLines={1}>
                    {templateName || msg('Antrenman planı')}
                </Text>

                <Pressable
                    onPress={handleSave}
                    disabled={saving || !canSave}
                    className={`px-4 py-2 active:opacity-70 ${!canSave ? 'opacity-40' : ''}`}
                >
                    <Text className="text-brand font-semibold text-base">{msg('Kaydet')}</Text>
                </Pressable>
            </View>

            <ScrollView
                className="flex-1"
                contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 48 }}
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
            >
                {/* ── SECTION 2 — TEMPLATE NAME ─────────────── */}
                <View className="mb-4">
                    <Text className="text-muted text-xs font-semibold uppercase tracking-wider mb-2">
                        {msg('Plan adı')}
                    </Text>
                    <TextInput
                        value={templateName}
                        onChangeText={setNameDirty}
                        accessibilityLabel={msg('Plan adı')}
                        maxLength={100}
                        placeholder={msg('Örn. Üst vücut A')}
                        placeholderTextColor={Colors.muted}
                        className="bg-soft rounded-xl px-4 py-3.5 text-ink text-base"
                    />
                </View>

                {/* ── SECTION 3 — DESCRIPTION ───────────────── */}
                <View className="mb-6">
                    <Text className="text-muted text-xs font-semibold uppercase tracking-wider mb-2">
                        {msg('Açıklama (isteğe bağlı)')}
                    </Text>
                    <TextInput
                        value={description}
                        onChangeText={setDescriptionDirty}
                        accessibilityLabel={msg('Plan açıklaması')}
                        placeholder={msg('Örn. Omuz ve sırt çalışması')}
                        placeholderTextColor={Colors.muted}
                        multiline
                        numberOfLines={3}
                        textAlignVertical="top"
                        className="bg-soft rounded-xl px-4 py-3.5 text-ink text-base"
                    />
                </View>

                {template && !hasChanges && template.exercises.length === exercises.length && (
                    <ShortPlan plan={template} names={exercises.map((e) => e.exerciseMeta.name)} />
                )}
                {/* ── SECTION 4 — EXERCISES ─────────────────── */}
                <View className="flex-row items-center justify-between mb-3">
                    <Text className="text-ink text-lg font-bold">
                        {msg('Hareketler')}{exercises.length > 0 ? ` (${exercises.length})` : ''}
                    </Text>
                </View>

                {exercises.map((entry) => {
                    const { templateExercise: te, exerciseMeta: meta } = entry;
                    return (
                        <View key={te.id} className="bg-soft rounded-2xl p-4 mb-3">
                            {/* Exercise header row */}
                            <View className="flex-row items-start justify-between mb-3">
                                <View className="flex-row items-center flex-1 mr-2">
                                    {/* Circular GIF or fallback icon */}
                                    <View className="w-[52px] h-[52px] rounded-full overflow-hidden bg-[#F5F5F5] border border-line mr-3 shrink-0">
                                        {meta.gifUrl ? (
                                            <Image
                                                source={{ uri: meta.gifUrl }}
                                                className="w-full h-full"
                                                resizeMode="cover"
                                            />
                                        ) : (
                                            <View className="w-full h-full bg-surface items-center justify-center">
                                                <Ionicons
                                                    name="barbell-outline"
                                                    size={22}
                                                    color={Colors.muted}
                                                />
                                            </View>
                                        )}
                                    </View>

                                    <View className="flex-1 shrink">
                                        <Text className="text-ink font-bold text-base mb-1" numberOfLines={2}>
                                            {meta.name}
                                        </Text>
                                        <View className="bg-line rounded-full px-2.5 py-0.5 self-start">
                                            <Text className="text-muted text-xs font-semibold">
                                                {formatLabel(meta.primaryMuscleGroup)}
                                            </Text>
                                        </View>
                                    </View>
                                </View>
                                <Pressable
                                    onPress={() => handleRemoveExercise(te.id)}
                                    className="w-11 h-11 items-center justify-center active:opacity-70"
                                >
                                    <Ionicons name="trash-outline" size={18} color={Colors.negative} />
                                </Pressable>
                            </View>

                            <PlanTargets
                                te={te}
                                meta={meta}
                                unit={unit}
                                values={drafts[te.id]}
                                onChange={(next) => {
                                    setDrafts((prev) => ({ ...prev, [te.id]: next }));
                                    setHasChanges(true);
                                }}
                            />
                        </View>
                    );
                })}

                {/* + Hareket ekle button */}
                <Pressable
                    onPress={() => setIsPickerVisible(true)}
                    className="border border-brand rounded-full py-3 items-center mb-6 active:opacity-70"
                >
                    <Text className="text-brand font-bold text-sm">{msg('+ Hareket ekle')}</Text>
                </Pressable>

                {/* ── SECTION 5 — SAVE + DELETE ─────────────── */}
                <Pressable
                    onPress={handleSave}
                    disabled={saving || !canSave}
                    className={`bg-brand rounded-full h-[52px] items-center justify-center mb-3 active:opacity-80 ${
                        !canSave ? 'opacity-50' : ''
                    }`}
                >
                    <Text className="text-white font-bold text-base">{msg('Değişiklikleri kaydet')}</Text>
                </Pressable>

                <Pressable
                    onPress={handleDelete}
                    className="border border-negative rounded-full h-[52px] items-center justify-center active:opacity-70"
                >
                    <Text className="text-negative font-bold text-base">{msg('Planı sil')}</Text>
                </Pressable>
            </ScrollView>

            {/* ── EXERCISE PICKER MODAL ─────────────────────── */}
            <ExercisePickerModal
                isVisible={isPickerVisible}
                onClose={() => setIsPickerVisible(false)}
                onSelectExercise={handleExerciseSelect}
            />
        </SafeAreaView>
    );
}
