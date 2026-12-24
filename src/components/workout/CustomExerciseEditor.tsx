import { msg } from '../../i18n/language';
import { useState, useRef } from 'react';
import {
    KeyboardAvoidingView,
    Modal,
    Platform,
    Pressable,
    ScrollView,
    Text,
    TextInput,
    View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { randomUUID } from 'expo-crypto';
import type { ExerciseMetadata, MuscleGroup, EquipmentType, LoadPattern } from '../../types/exercise.types';
import type { MeasureKind } from '../../types/workout.types';
import { saveCustomExercise, StaleExerciseError } from '../../services/storage/exerciseStorage';
import { Colors } from '../../constants/theme';
import { exerciseLabel } from './ExerciseThumbnail';

const groups: MuscleGroup[] = ['CHEST', 'BACK', 'LEGS', 'SHOULDERS', 'ARMS', 'CORE', 'FULL_BODY'];
const gears: EquipmentType[] = [
    'DUMBBELL',
    'BARBELL',
    'KETTLEBELL',
    'MACHINE',
    'CABLE',
    'SMITH_MACHINE',
    'BODYWEIGHT',
    'OTHER',
];
export const modes: Record<MeasureKind, string> = {
    get strength() { return msg('Yük ve tekrar'); },
    get body() { return msg('Vücut ağırlığı ve tekrar'); },
    get timed() { return msg('Süre'); },
    get carry() { return msg('Yük ve mesafe'); },
    get cardio() { return msg('Kardiyo'); },
    get assisted() { return msg('Destek ve tekrar'); },
};
export const patterns: Record<LoadPattern, string> = {
    get standard() { return msg('Standart'); },
    get single() { return msg('Tek dambıl'); },
    get paired() { return msg('İki dambıl'); },
    get sides() { return msg('Sağ ve sol ayrı'); },
    get pairedSides() { return msg('İki dambıl, sağ ve sol ayrı'); },
    get alternating() { return msg('Dönüşümlü'); },
};
const options = (kind: MeasureKind, gear: EquipmentType): LoadPattern[] => {
    if (kind === 'strength' && gear === 'DUMBBELL') return Object.keys(patterns) as LoadPattern[];
    if (kind === 'carry' && gear === 'DUMBBELL') return ['standard', 'paired'];
    if (kind === 'strength' || kind === 'body') return ['standard', 'sides'];
    return ['standard'];
};
function Choices<T extends string>({
    title,
    items,
    value,
    onChange,
    label = exerciseLabel,
}: {
    title: string;
    items: T[];
    value: T;
    onChange: (v: T) => void;
    label?: (v: T) => string;
}) {
    return (
        <View className="mt-5">
            <Text className="text-ink font-outfit-semibold mb-2">{title}</Text>
            <View className="flex-row flex-wrap gap-2">
                {items.map((i) => (
                    <Pressable
                        key={i}
                        accessibilityRole="button"
                        accessibilityState={{ selected: i === value }}
                        onPress={() => onChange(i)}
                        style={{
                            minHeight: 48,
                            paddingHorizontal: 14,
                            borderRadius: 18,
                            justifyContent: 'center',
                            backgroundColor: i === value ? Colors.brand : Colors.soft,
                        }}
                    >
                        <Text style={{ color: i === value ? Colors.surface : Colors.ink }}>{label(i)}</Text>
                    </Pressable>
                ))}
            </View>
        </View>
    );
}

export default function CustomExerciseEditor({
    initial,
    seedName,
    onSaved,
    onClose,
}: {
    initial?: ExerciseMetadata;
    seedName?: string;
    onSaved: (entry: ExerciseMetadata) => void;
    onClose: () => void;
}) {
    const [name, setName] = useState(initial?.name ?? seedName?.trim().slice(0, 100) ?? '');
    const [note, setNote] = useState(initial?.instructions ?? '');
    const [group, setGroup] = useState<MuscleGroup>(initial?.primaryMuscleGroup ?? 'FULL_BODY');
    const [gear, setGear] = useState<EquipmentType>(initial?.equipment ?? 'DUMBBELL');
    const [kind, setKind] = useState<MeasureKind>(initial?.measurement ?? 'strength');
    const [pattern, setPattern] = useState<LoadPattern>(initial?.loadPattern ?? 'standard');
    const [error, setError] = useState('');
    const busy = useRef(false);
    const available = options(kind, gear);
    const save = async () => {
        if (!name.trim()) {
            setError(msg('Hareket adını yaz.'));
            return;
        }
        if (busy.current) return;
        busy.current = true;
        try {
            const now = new Date().toISOString();
            const entry: ExerciseMetadata = {
                id: initial?.id ?? randomUUID(),
                createdAt: now,
                category: 'ACCESSORY',
                primaryMuscles: [],
                idealRepsMin: 1,
                idealRepsMax: 1,
                isBilateral: pattern === 'paired',
                ...initial,
                updatedAt: now,
                isCustom: true,
                name: name.trim(),
                primaryMuscleGroup: group,
                equipment: gear,
                measurement: kind,
                loadPattern: pattern,
                instructions: note.trim() || undefined,
            };
            await saveCustomExercise(entry, initial);
            onSaved(entry);
        } catch (e) {
            busy.current = false;
            setError(
                e instanceof StaleExerciseError
                    ? msg('Hareket başka bir yerde değişti. Düzenlemelerin kaydedilmedi. Notlarını kopyalayıp Vazgeç ile son sürüme dön.')
                    : msg('Kaydedilemedi. Bilgilerini kontrol edip yeniden dene.'),
            );
        }
    };
    return (
        <Modal animationType="slide" onRequestClose={onClose}>
            <SafeAreaView className="bg-canvas flex-1">
                <View className="flex-row items-center px-5 py-3">
                    <Text accessibilityRole="header" className="flex-1 text-ink text-xl font-outfit-bold">
                        {initial ? msg('Hareketi düzenle') : msg('Kişisel hareket')}
                    </Text>
                    <Pressable
                        accessibilityRole="button"
                        onPress={onClose}
                        className="min-h-12 justify-center px-2"
                    >
                        <Text className="text-brand">{msg('Vazgeç')}</Text>
                    </Pressable>
                </View>
                <KeyboardAvoidingView
                    style={{ flex: 1 }}
                    behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                >
                    <ScrollView
                        keyboardShouldPersistTaps="handled"
                        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 48 }}
                    >
                        <TextInput
                            value={name}
                            onChangeText={setName}
                            accessibilityLabel={msg('Hareket adı')}
                            placeholder={msg('Hareket adı')}
                            maxLength={100}
                            placeholderTextColor={Colors.muted}
                            className="bg-surface text-ink text-base p-4 rounded-2xl"
                        />
                        <Choices<MuscleGroup> title={msg('Bölge')} items={groups} value={group} onChange={setGroup} />
                        {initial ? (
                            <View className="bg-soft rounded-2xl mt-5 p-4">
                                <Text className="text-ink">
                                    {exerciseLabel(gear)} · {modes[kind]} · {patterns[pattern]}
                                </Text>
                                <Text className="text-muted mt-2">
                                    {msg('Geçmişini korumak için ekipman veya ölçüm türünü değiştirmek istediğinde yeni bir hareket oluştur.')}
                                </Text>
                            </View>
                        ) : (
                            <>
                                <Choices<EquipmentType>
                                    title={msg('Ekipman')}
                                    items={gears}
                                    value={gear}
                                    onChange={(g) => {
                                        setGear(g);
                                        setPattern('standard');
                                        setKind(g === 'BODYWEIGHT' ? 'body' : 'strength');
                                    }}
                                />
                                <Choices<MeasureKind>
                                    title={msg('Ölçüm')}
                                    items={Object.keys(modes) as MeasureKind[]}
                                    value={kind}
                                    label={(v) => modes[v]}
                                    onChange={(v) => {
                                        setKind(v);
                                        setPattern('standard');
                                    }}
                                />
                                {available.length > 1 && (
                                    <Choices<LoadPattern>
                                        title={msg('Uygulama biçimi')}
                                        items={available}
                                        value={pattern}
                                        onChange={setPattern}
                                        label={(v) => patterns[v]}
                                    />
                                )}
                                <Text className="text-muted mt-3">
                                    {msg('Ölçüm ve ekipman kayıttan sonra sabit kalır.')}
                                </Text>
                            </>
                        )}
                        <TextInput
                            value={note}
                            onChangeText={setNote}
                            accessibilityLabel={msg('Hareket notu')}
                            placeholder={msg('Kendi notun (isteğe bağlı)')}
                            multiline
                            maxLength={2000}
                            placeholderTextColor={Colors.muted}
                            className="bg-surface text-ink text-base p-4 mt-5 rounded-2xl"
                        />
                        <Text className="text-muted mt-3">{msg('Hareket ve notun hesabınla eşitlenir.')}</Text>
                        {!!error && (
                            <Text accessibilityRole="alert" className="mt-4 text-ink">
                                {error}
                            </Text>
                        )}
                        <Pressable
                            accessibilityRole="button"
                            onPress={save}
                            className="min-h-12 bg-brand items-center justify-center mt-5 rounded-full"
                        >
                            <Text className="text-white font-outfit-semibold">
                                {error ? msg('Tekrar dene') : msg('Kaydet')}
                            </Text>
                        </Pressable>
                    </ScrollView>
                </KeyboardAvoidingView>
            </SafeAreaView>
        </Modal>
    );
}
