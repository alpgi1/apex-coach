import { countLabel, msg } from '../src/i18n/language';
import CatalogEmpty from '../src/components/workout/CatalogEmpty';
import CustomExerciseEditor from '../src/components/workout/CustomExerciseEditor';
import ExerciseThumbnail, { exerciseLabel, subtitle } from '../src/components/workout/ExerciseThumbnail';
import { Colors } from '../src/constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import {
    ActivityIndicator,
    FlatList,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import AnimatedBackground from '../src/components/layout/AnimatedBackground';
import { useCatalog, libraryFilters } from '../src/hooks/useCatalog';
import { ExerciseMetadata, MuscleGroup } from '../src/types/exercise.types';

/* ────────────────────────── constants ──────────────────────── */

const MUSCLE_GROUPS: MuscleGroup[] = ['CHEST', 'BACK', 'LEGS', 'SHOULDERS', 'ARMS', 'CORE', 'FULL_BODY'];

/* ────────────────────────── component ─────────────────────── */

export default function ExercisesScreen() {
    const router = useRouter();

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
        group: activeMuscleGroup,
        handleGroupPress,
        handleSearch,
    } = useCatalog();
    useFocusEffect(
        useCallback(() => {
            retry();
        }, [retry]),
    );

    /* ── navigate to detail ────────────────────────────────── */
    const handlePress = (item: ExerciseMetadata) => {
        router.push({
            pathname: '/exercise-detail' as any,
            params: { id: item.id },
        });
    };

    /* ── row renderer ──────────────────────────────────────── */
    const renderItem = ({ item }: { item: ExerciseMetadata }) => (
        <View style={{ flexDirection: 'row', alignItems: 'center', paddingRight: 8 }}>
            <Pressable
                accessibilityRole="button"
                onPress={() => handlePress(item)}
                style={[styles.row, { flex: 1 }]}
            >
                <ExerciseThumbnail exercise={item} />

                {/* Text */}
                <View style={styles.rowInfo}>
                    <Text style={styles.rowName} numberOfLines={2}>
                        {item.name}
                    </Text>
                    {subtitle(item) && <Text className="text-brand text-sm mb-1">{subtitle(item)}</Text>}
                    <Text style={styles.rowMuscle} numberOfLines={1}>
                        {item.archived ? (item.isCustom ? msg('Arşiv ·') + ' ' : msg('Kaldırıldı ·') + ' ') : ''}
                        {exerciseLabel(item.primaryMuscleGroup)} · {exerciseLabel(item.equipment)}
                    </Text>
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

    const renderSeparator = () => <View style={styles.separator} />;

    /* ══════════════════════ render ═════════════════════════── */
    return (
        <View style={styles.root}>
            <AnimatedBackground />
            {creating && (
                <CustomExerciseEditor
                    seedName={query}
                    onClose={() => setCreating(false)}
                    onSaved={(entry) => {
                        setCreating(false);
                        retry();
                        handlePress(entry);
                    }}
                />
            )}

            <SafeAreaView edges={['top']} style={{ flex: 1 }}>
                {/* ── HEADER ──────────────────────────────────── */}
                <View style={styles.header}>
                    <Pressable
                        accessibilityLabel={msg('Geri')}
                        accessibilityRole="button"
                        onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
                        style={styles.headerBtn}
                    >
                        <Ionicons name="arrow-back" size={22} color={Colors.ink} />
                    </Pressable>
                    <Text style={[styles.headerTitle, { flex: 1, textAlign: 'center' }]}>
                        {msg('Hareket kütüphanesi')}
                    </Text>
                    <Pressable
                        accessibilityLabel={msg('Kişisel hareket oluştur')}
                        accessibilityRole="button"
                        onPress={() => setCreating(true)}
                        className="w-12 h-12 items-center justify-center bg-brand rounded-full"
                    >
                        <Ionicons name="add" size={24} color={Colors.surface} />
                    </Pressable>
                </View>

                {/* ── SEARCH BAR ──────────────────────────────── */}
                <View style={styles.searchContainer}>
                    <View style={styles.searchBar}>
                        <Ionicons name="search" size={18} color={Colors.muted} style={{ marginRight: 8 }} />
                        <TextInput
                            style={styles.searchInput}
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
                            >
                                <Ionicons name="close-circle" size={18} color={Colors.muted} />
                            </Pressable>
                        )}
                    </View>
                </View>

                {/* ── MUSCLE GROUP CHIPS ──────────────────────── */}
                <View style={{ marginBottom: 8 }}>
                    <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        contentContainerStyle={{ paddingHorizontal: 16 }}
                        keyboardShouldPersistTaps="handled"
                    >
                        {libraryFilters.map((f) => (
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
                        {MUSCLE_GROUPS.map((mg, index) => {
                            const active = activeMuscleGroup === mg;
                            return (
                                <Pressable
                                    key={mg}
                                    accessibilityRole="button"
                                    accessibilityState={{ selected: active }}
                                    onPress={() => handleGroupPress(mg)}
                                    style={[
                                        styles.chip,
                                        active ? styles.chipActive : styles.chipInactive,
                                        index < MUSCLE_GROUPS.length - 1 && { marginRight: 8 },
                                    ]}
                                >
                                    <Text
                                        style={[
                                            styles.chipText,
                                            active ? styles.chipTextActive : styles.chipTextInactive,
                                        ]}
                                    >
                                        {exerciseLabel(mg)}
                                    </Text>
                                </Pressable>
                            );
                        })}
                    </ScrollView>
                </View>

                {/* ── COUNT ───────────────────────────────────── */}
                {!isLoading && <Text style={styles.countText}>{countLabel(exercises.length, 'hareket')}</Text>}

                {/* ── LIST ────────────────────────────────────── */}
                {isLoading ? (
                    <View style={styles.center}>
                        <ActivityIndicator size="large" color={Colors.brand} />
                        <Text style={styles.loadingText}>{msg('Hareketler yükleniyor…')}</Text>
                    </View>
                ) : failed ? (
                    <Pressable accessibilityRole="button" onPress={retry} className="items-center py-12">
                        <Text className="text-ink">{msg('Katalog okunamadı.')}</Text>
                        <Text className="text-brand font-outfit-semibold p-4">{msg('Tekrar dene')}</Text>
                    </Pressable>
                ) : exercises.length === 0 ? (
                    <CatalogEmpty
                        filter={filter}
                        hasQuery={!!query.trim() || !!activeMuscleGroup}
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
                        contentContainerStyle={{ paddingBottom: 40 }}
                        keyboardShouldPersistTaps="handled"
                    />
                )}
            </SafeAreaView>
        </View>
    );
}

/* ────────────────────────── styles ─────────────────────────── */

const styles = StyleSheet.create({
    root: { flex: 1, backgroundColor: Colors.canvas },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 16,
        paddingVertical: 10,
    },
    headerBtn: {
        width: 48,
        height: 48,
        borderRadius: 20,
        backgroundColor: Colors.surface,
        alignItems: 'center',
        justifyContent: 'center',
    },
    headerTitle: {
        color: Colors.ink,
        fontSize: 20,
        fontWeight: 'bold',
        fontFamily: 'Outfit_700Bold',
    },
    searchContainer: { paddingHorizontal: 16, marginBottom: 10 },
    searchBar: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: Colors.surface,
        borderRadius: 12,
        paddingHorizontal: 14,
        paddingVertical: 10,
        borderWidth: 1,
        borderColor: Colors.line,
    },
    searchInput: {
        flex: 1,
        color: Colors.ink,
        fontSize: 15,
        fontFamily: 'Outfit_400Regular',
    },
    chip: {
        minHeight: 48,
        justifyContent: 'center',
        borderRadius: 999,
        paddingHorizontal: 14,
        paddingVertical: 7,
        borderWidth: 1,
    },
    chipActive: { backgroundColor: Colors.brand, borderColor: Colors.brand },
    chipInactive: { backgroundColor: Colors.line, borderColor: Colors.line },
    chipText: { fontSize: 13, fontWeight: '600', fontFamily: 'Outfit_600SemiBold' },
    chipTextActive: { color: Colors.surface },
    chipTextInactive: { color: Colors.muted },
    countText: {
        color: Colors.muted,
        fontSize: 12,
        fontFamily: 'Outfit_400Regular',
        paddingHorizontal: 16,
        marginBottom: 6,
    },
    row: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 10,
        paddingHorizontal: 16,
    },
    rowInfo: { flex: 1, marginLeft: 14, marginRight: 8 },
    rowName: {
        color: Colors.ink,
        fontSize: 16,
        fontWeight: '600',
        fontFamily: 'Outfit_600SemiBold',
        marginBottom: 2,
    },
    rowMuscle: {
        color: Colors.muted,
        fontSize: 13,
        fontFamily: 'Outfit_400Regular',
    },
    separator: {
        height: StyleSheet.hairlineWidth,
        backgroundColor: Colors.surface,
        marginLeft: 82,
        marginRight: 16,
    },
    center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
    loadingText: {
        color: Colors.muted,
        fontSize: 14,
        marginTop: 12,
        fontFamily: 'Outfit_500Medium',
    },
});
