import { msg } from '../../i18n/language';
import CatalogEmpty from './CatalogEmpty';
import CustomExerciseEditor from './CustomExerciseEditor';
import ExerciseThumbnail, { exerciseLabel, subtitle } from './ExerciseThumbnail';
import { Colors } from '../../constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import {
    ActivityIndicator,
    FlatList,
    KeyboardAvoidingView,
    Modal,
    Platform,
    Pressable,
    ScrollView,
    Text,
    TextInput,
    View,
} from 'react-native';

import { useCatalog, catalogFilters } from '../../hooks/useCatalog';
import { ExerciseMetadata, MuscleGroup } from '../../types/exercise.types';

/* ────────────────────────── props ──────────────────────────── */

interface ExercisePickerModalProps {
    isVisible: boolean;
    onClose: () => void;
    onSelectExercise: (exercise: ExerciseMetadata) => void;
}

/* ────────────────────────── constants ──────────────────────── */

const MUSCLE_GROUPS: MuscleGroup[] = ['CHEST', 'BACK', 'LEGS', 'SHOULDERS', 'ARMS', 'CORE', 'FULL_BODY'];

/* ────────────────────────── helpers ────────────────────────── */

/* ────────────────────────── component ─────────────────────── */

export default function ExercisePickerModal({
    isVisible,
    onClose,
    onSelectExercise,
}: ExercisePickerModalProps) {
    const [creating, setCreating] = useState(false);
    const {
        exercises,
        query,
        failed,
        retry,
        clear,
        isLoading,
        star,
        filter,
        setFilter,
        setQuery,
        group: activeGroup,
        setGroup: setActiveGroup,
        handleGroupPress,
        handleSearch,
    } = useCatalog(isVisible);

    /* ── select handler ─────────────────────────────────────── */
    const handleSelect = (exercise: ExerciseMetadata) => {
        onSelectExercise(exercise);
        onClose();
        setQuery('');
        setActiveGroup(null);
    };

    /* ── reset on close ─────────────────────────────────────── */
    useEffect(() => {
        if (!isVisible) {
            setCreating(false);
            setQuery('');
            setActiveGroup(null);
        }
    }, [isVisible]);

    /* ── row renderer ───────────────────────────────────────── */
    const renderItem = ({ item }: { item: ExerciseMetadata }) => (
        <View style={{ flexDirection: 'row', alignItems: 'center', paddingRight: 8 }}>
            <Pressable
                accessibilityRole="button"
                onPress={() => handleSelect(item)}
                className="flex-1 flex-row items-center py-4 pl-4 active:bg-line"
            >
                <ExerciseThumbnail exercise={item} />

                <View className="flex-1 mx-3">
                    <Text className="text-ink text-base font-outfit-bold mb-1.5">{item.name}</Text>
                    {subtitle(item) && <Text className="text-brand text-sm mb-1">{subtitle(item)}</Text>}
                    <View className="flex-row flex-wrap gap-2">
                        <View className="bg-line rounded-full px-2.5 py-0.5">
                            <Text className="text-muted text-xs font-outfit-semibold">
                                {exerciseLabel(item.primaryMuscleGroup)}
                            </Text>
                        </View>
                        <View className="bg-line rounded-full px-2.5 py-0.5">
                            <Text className="text-muted text-xs font-outfit-semibold">
                                {exerciseLabel(item.equipment)}
                            </Text>
                        </View>
                    </View>
                </View>
            </Pressable>
            <Pressable
                accessibilityRole="button"
                accessibilityLabel={item.name + (item.favorite ? ' ' + msg('favorilerden çıkar') : ' ' + msg('favorilere ekle'))}
                onPress={(e) => {
                    e.stopPropagation();
                    void star(item.id);
                }}
                style={{ height: 48, width: 48, alignItems: 'center', justifyContent: 'center' }}
            >
                <Ionicons
                    name={item.favorite ? 'star' : 'star-outline'}
                    size={21}
                    color={item.favorite ? Colors.brand : Colors.muted}
                />
            </Pressable>
        </View>
    );

    const renderSeparator = () => <View className="h-px bg-line mx-4" />;

    /* ══════════════════════ render ═════════════════════════── */
    return (
        <Modal visible={isVisible} animationType="slide" transparent onRequestClose={onClose}>
            {creating && (
                <CustomExerciseEditor
                    seedName={query}
                    onClose={() => setCreating(false)}
                    onSaved={(entry) => {
                        setCreating(false);
                        handleSelect(entry);
                    }}
                />
            )}
            <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
                {/* Backdrop */}
                <Pressable accessible={false} onPress={onClose} className="flex-1 bg-black/50" />

                {/* Bottom sheet */}
                <View className="bg-surface rounded-t-3xl pb-10 max-h-[85%]">
                    {/* Handle bar */}
                    <View className="items-center pt-3 pb-2">
                        <View className="w-10 h-1 rounded-full bg-line" />
                    </View>

                    {/* Header */}
                    <View className="flex-row items-center justify-between px-5 pb-3">
                        <Text className="text-ink text-xl flex-1 font-outfit-bold">{msg('Hareket ekle')}</Text>
                        <Pressable
                            accessibilityLabel={msg('Kişisel hareket oluştur')}
                            accessibilityRole="button"
                            onPress={() => setCreating(true)}
                            className="w-12 h-12 items-center justify-center bg-brand rounded-full"
                        >
                            <Ionicons name="add" size={24} color={Colors.surface} />
                        </Pressable>
                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={msg('Kapat')}
                            onPress={onClose}
                            className="w-12 h-12 ml-2 items-center justify-center rounded-full bg-soft active:opacity-70"
                        >
                            <Ionicons name="close" size={18} color={Colors.muted} />
                        </Pressable>
                    </View>

                    {/* Search input */}
                    <View className="mx-4 mb-3 flex-row items-center bg-soft rounded-xl px-3 py-2.5">
                        <Ionicons name="search" size={18} color={Colors.muted} style={{ marginRight: 8 }} />
                        <TextInput
                            className="flex-1 text-ink text-base"
                            accessibilityLabel={msg('Hareket ara')}
                            placeholder={msg('Hareket ara')}
                            placeholderTextColor={Colors.muted}
                            value={query}
                            onChangeText={handleSearch}
                            autoCapitalize="none"
                            autoCorrect={false}
                        />
                        {query.length > 0 && (
                            <Pressable
                                accessibilityRole="button"
                                accessibilityLabel={msg('Aramayı temizle')}
                                hitSlop={12}
                                onPress={() => handleSearch('')}
                                className="ml-2 active:opacity-70"
                            >
                                <Ionicons name="close-circle" size={18} color={Colors.muted} />
                            </Pressable>
                        )}
                    </View>

                    {/* Muscle group filter chips */}
                    <View style={{ marginBottom: 12 }}>
                        <ScrollView
                            horizontal
                            showsHorizontalScrollIndicator={false}
                            contentContainerStyle={{ paddingHorizontal: 16 }}
                            keyboardShouldPersistTaps="handled"
                        >
                            {catalogFilters.map((f) => (
                                <Pressable
                                    key={f}
                                    accessibilityRole="button"
                                    accessibilityState={{ selected: filter === f }}
                                    onPress={() => setFilter(filter === f ? null : f)}
                                    style={{
                                        borderRadius: 22,
                                        paddingHorizontal: 15,
                                        justifyContent: 'center',
                                        minHeight: 48,
                                        marginRight: 7,
                                        backgroundColor: filter === f ? Colors.brand : Colors.soft,
                                    }}
                                >
                                    <Text
                                        style={{
                                            color: filter === f ? Colors.surface : Colors.ink,
                                            fontFamily: 'Outfit_600SemiBold',
                                        }}
                                    >
                                        {msg(f)}
                                    </Text>
                                </Pressable>
                            ))}
                            {MUSCLE_GROUPS.map((group, index) => {
                                const active = activeGroup === group;
                                return (
                                    <Pressable
                                        key={group}
                                        accessibilityRole="button"
                                        accessibilityState={{ selected: active }}
                                        onPress={() => handleGroupPress(group)}
                                        style={{
                                            backgroundColor: active ? Colors.brand : Colors.soft,
                                            borderRadius: 999,
                                            paddingHorizontal: 14,
                                            minHeight: 48,
                                            justifyContent: 'center',
                                            paddingVertical: 8,
                                            borderWidth: 1,
                                            borderColor: active ? Colors.brand : Colors.line,
                                            marginRight: index < MUSCLE_GROUPS.length - 1 ? 8 : 0,
                                        }}
                                    >
                                        <Text
                                            style={{
                                                color: active ? Colors.surface : Colors.muted,
                                                fontSize: 13,
                                                fontWeight: '600',
                                            }}
                                        >
                                            {exerciseLabel(group)}
                                        </Text>
                                    </Pressable>
                                );
                            })}
                        </ScrollView>
                    </View>

                    {/* List */}
                    {isLoading ? (
                        <View className="items-center justify-center py-16">
                            <ActivityIndicator size="large" color={Colors.brand} />
                            <Text className="text-muted text-sm mt-3">{msg('Hareketler yükleniyor…')}</Text>
                        </View>
                    ) : failed ? (
                        <Pressable accessibilityRole="button" onPress={retry} className="items-center py-12">
                            <Text className="text-ink">{msg('Katalog okunamadı.')}</Text>
                            <Text className="text-brand font-outfit-semibold p-4">{msg('Tekrar dene')}</Text>
                        </Pressable>
                    ) : exercises.length === 0 ? (
                        <CatalogEmpty
                            filter={filter}
                            hasQuery={!!query.trim() || !!activeGroup}
                            clear={clear}
                            create={() => setCreating(true)}
                        />
                    ) : (
                        <FlatList
                            data={exercises}
                            keyExtractor={(item) => item.id}
                            renderItem={renderItem}
                            ItemSeparatorComponent={renderSeparator}
                            showsVerticalScrollIndicator={false}
                            keyboardShouldPersistTaps="handled"
                        />
                    )}
                </View>
            </KeyboardAvoidingView>
        </Modal>
    );
}
