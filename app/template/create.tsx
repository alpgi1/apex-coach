import { msg } from '../../src/i18n/language';
import { Alert } from 'react-native';
import { PlanTargets, Targets, readTargets } from '../../src/components/workout/PlanTargets';
import { useUserStore } from '../../src/store/userStore';
import { Colors } from '../../src/constants/theme';
import { Ionicons } from '@expo/vector-icons';
import * as Crypto from 'expo-crypto';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View, Image } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import ExercisePickerModal from '../../src/components/workout/ExercisePickerModal';
import { saveTemplate } from '../../src/services/storage/templateStorage';
import { useAuthStore } from '../../src/store/authStore';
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

export default function CreateTemplateScreen() {
    const router = useRouter();

    const [templateName, setTemplateName] = useState<string>('');
    const [description, setDescription] = useState<string>('');
    const [exercises, setExercises] = useState<ExerciseEntry[]>([]);
    const [isPickerVisible, setIsPickerVisible] = useState<boolean>(false);

    const canSave = templateName.trim().length > 0 && exercises.length > 0;

    /* ── handlers ────────────────────────────────────────────── */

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
    };

    const [drafts, setDrafts] = useState<Targets>({});
    const [unit] = useState(() => useUserStore.getState().weightUnit);
    const [saving, setSaving] = useState(false);

    const handleSave = async () => {
        if (!canSave) return;

        if (saving) return;
        setSaving(true);
        try {
            const muscleGroups: MuscleGroup[] = [
                ...new Set(exercises.map((e) => e.exerciseMeta.primaryMuscleGroup)),
            ];

            const now = new Date().toISOString();

            const template: WorkoutTemplate = {
                id: Crypto.randomUUID(),
                name: templateName.trim(),
                description: description.trim() || undefined,
                exercises: readTargets(exercises, drafts, unit),
                primaryMuscleGroups: muscleGroups,
                createdAt: now,
                updatedAt: now,
            };

            await saveTemplate(template);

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

    /* ══════════════════════════ ui ═════════════════════════════ */

    return (
        <SafeAreaView className="flex-1 bg-surface">
            {/* ── SECTION 1 — HEADER ────────────────────────── */}
            <View className="flex-row items-center justify-between px-4 py-3">
                <Pressable
                    onPress={() => router.back()}
                    className="w-11 h-11 items-center justify-center rounded-full bg-soft active:opacity-70"
                >
                    <Ionicons name="chevron-back" size={22} color={Colors.ink} />
                </Pressable>

                <Text className="text-ink text-lg font-bold">{msg('Yeni plan')}</Text>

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
                        onChangeText={setTemplateName}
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
                        onChangeText={setDescription}
                        accessibilityLabel={msg('Plan açıklaması')}
                        placeholder={msg('Örn. Omuz ve sırt çalışması')}
                        placeholderTextColor={Colors.muted}
                        multiline
                        numberOfLines={3}
                        textAlignVertical="top"
                        className="bg-soft rounded-xl px-4 py-3.5 text-ink text-base"
                    />
                </View>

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

                {/* ── SECTION 5 — SAVE BUTTON ───────────────── */}
                <Pressable
                    onPress={handleSave}
                    disabled={saving || !canSave}
                    className={`bg-brand rounded-full h-[52px] items-center justify-center active:opacity-80 ${
                        !canSave ? 'opacity-50' : ''
                    }`}
                >
                    <Text className="text-white font-bold text-base">{msg('Planı kaydet')}</Text>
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
