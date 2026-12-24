import { countLabel, msg, getLanguage } from '../../src/i18n/language';
import { Photos, planCovers } from '../../src/constants/photos';
import { Colors } from '../../src/constants/theme';
import { Ionicons } from '@expo/vector-icons';

import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState, useRef } from 'react';
import { Alert, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import AnimatedBackground from '../../src/components/layout/AnimatedBackground';
import { FEATURED_PLANS } from '../../src/data/featuredPlans';
import db from '../../src/services/storage/database';
import { canonicalId } from '../../src/services/storage/defaultExercises';
import { guideFor } from '../../src/services/storage/instructionsMigration';
import {
    saveFeaturedPlan,
    featuredExercises,
    UnavailablePlanError,
} from '../../src/services/storage/featuredPlanStorage';
import { useAuthStore } from '../../src/store/authStore';

/* ─────────────────────────── screen ────────────────────────── */

export default function FeaturedPlanDetailScreen() {
    const router = useRouter();
    const { id } = useLocalSearchParams<{ id: string }>();

    const plan = FEATURED_PLANS.find((p) => p.id === id) ?? null;
    const [isSaving, setIsSaving] = useState(false);

    const locked = useRef(false);
    const back = () => (router.canGoBack() ? router.back() : router.replace('/'));
    const handleAddToMyPlans = () => {
        if (!plan || locked.current) return;
        const source = db;
        const account = useAuthStore.getState().session?.user.id;
        locked.current = true;
        const unlock = () => {
            locked.current = false;
        };
        Alert.alert(
            msg('Planlarıma ekle'),
            msg('$0 programındaki $1 antrenman ayrı planlar olarak kaydedilsin mi?', plan.name, plan.sessions.length),
            [
                { text: msg('Vazgeç'), style: 'cancel', onPress: unlock },
                {
                    text: msg('Ekle'),
                    onPress: () => {
                        if (!account || source !== db || useAuthStore.getState().session?.user.id !== account) {
                            unlock();
                            return;
                        }
                        setIsSaving(true);
                        try {
                            saveFeaturedPlan(plan.id, account, source);
                            Alert.alert(
                                msg('Planlar eklendi'),
                                msg('$0 antrenman planlarına kaydedildi.', plan.sessions.length),
                                [
                                    {
                                        text: msg('Tamam'),
                                        onPress: () => {
                                            if (source === db) back();
                                        },
                                    },
                                ],
                                { cancelable: false },
                            );
                        } catch (e) {
                            unlock();
                            setIsSaving(false);
                            Alert.alert(
                                msg('Planlar eklenemedi'),
                                e instanceof UnavailablePlanError
                                    ? msg('Bazı hareketler artık kullanılamıyor. Kataloğu eşitleyip tekrar dene.')
                                    : msg('Hiçbir antrenman eklenmedi. Tekrar dene.'),
                            );
                        }
                    },
                },
            ],
            { cancelable: false },
        );
    };

    if (!plan) {
        return (
            <View style={styles.root}>
                <AnimatedBackground />
                <SafeAreaView edges={['top']} style={styles.center}>
                    <Text style={styles.emptyText}>{msg('Plan bulunamadı')}</Text>
                    <Pressable
                        accessibilityLabel={msg('Geri')}
                        accessibilityRole="button"
                        onPress={back}
                        style={styles.backBtn}
                    >
                        <Text style={styles.backBtnText}>{msg('Geri dön')}</Text>
                    </Pressable>
                </SafeAreaView>
            </View>
        );
    }

    return (
        <View style={styles.root}>
            <AnimatedBackground />

            <SafeAreaView style={{ flex: 1 }} edges={['top']}>
                {/* ── HEADER ── */}
                <View style={styles.header}>
                    <Pressable
                        accessibilityLabel={msg('Geri')}
                        accessibilityRole="button"
                        onPress={back}
                        style={styles.headerBtn}
                    >
                        <Ionicons name="arrow-back" size={22} color={Colors.ink} />
                    </Pressable>
                    <Text style={styles.headerTitle} numberOfLines={1}>
                        {plan.name}
                    </Text>
                    <View style={{ width: 40 }} />
                </View>

                <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 120 }}>
                    {/* ── PLAN HERO ── */}
                    <View style={styles.heroCard}>
                        <Image source={planCovers[plan.id] ?? Photos.rack} style={styles.heroImage} />
                        <View style={{ flex: 1 }}>
                            <View style={styles.heroTagRow}>
                                <View
                                    style={[
                                        styles.tag,
                                        { backgroundColor: Colors.tint, borderColor: Colors.tint },
                                    ]}
                                >
                                    <Text style={[styles.tagText, { color: Colors.brand }]}>{plan.tag}</Text>
                                </View>
                                <View
                                    style={[
                                        styles.tag,
                                        { backgroundColor: Colors.line, borderColor: Colors.line },
                                    ]}
                                >
                                    <Ionicons name="calendar-outline" size={11} color={Colors.muted} />
                                    <Text style={styles.tagTextDim}>{plan.daysPerWeek} {msg('gün / hafta')}</Text>
                                </View>
                            </View>
                            <Text style={styles.heroDesc}>{plan.description}</Text>
                        </View>
                    </View>

                    {/* ── SESSIONS ── */}
                    <View style={styles.sectionHeader}>
                        <Text style={styles.sectionLabel}>{msg('ANTRENMANLAR')}</Text>
                        <Text style={styles.sectionCount}>{countLabel(plan.sessions.length, 'seans')}</Text>
                    </View>

                    {plan.sessions.map((session, sIdx) => (
                        <View key={sIdx} style={styles.sessionCard}>
                            <View style={styles.sessionHeader}>
                                <View style={[styles.sessionNum, { backgroundColor: Colors.tint }]}>
                                    <Text style={[styles.sessionNumText, { color: Colors.brand }]}>
                                        {sIdx + 1}
                                    </Text>
                                </View>
                                <Text style={styles.sessionName}>{session.name}</Text>
                                <Text style={styles.sessionExCount}>{countLabel(session.exercises.length, 'hareket')}</Text>
                            </View>

                            {session.exercises.map((ex, eIdx) => {
                                const movement = featuredExercises.get(canonicalId(ex.exerciseId));
                                return (
                                    <View
                                        key={eIdx}
                                        style={[
                                            styles.exerciseRow,
                                            eIdx === session.exercises.length - 1 && { borderBottomWidth: 0 },
                                        ]}
                                    >
                                        <Text style={styles.exerciseName} numberOfLines={2}>
                                            {movement
                                                ? (getLanguage() === 'en' ? movement.name : guideFor(movement)?.title ?? movement.name)
                                                : msg('Hareket bulunamadı')}
                                        </Text>
                                        <Text style={styles.exerciseSets}>
                                            {ex.targetSets} ×{' '}
                                            {movement?.measurement === 'timed' ? msg('süre') : ex.targetRepsMin}
                                            {ex.targetRepsMax !== ex.targetRepsMin
                                                ? `–${ex.targetRepsMax}`
                                                : ''}
                                        </Text>
                                    </View>
                                );
                            })}
                        </View>
                    ))}
                </ScrollView>

                {/* ── ADD TO MY PLANS BUTTON ── */}
                <View style={styles.bottomBar}>
                    <Pressable
                        accessibilityRole="button"
                        onPress={handleAddToMyPlans}
                        disabled={isSaving}
                        style={[styles.addBtn, { backgroundColor: Colors.brand }]}
                        className="active:opacity-80"
                    >
                        <Ionicons name="add-circle-outline" size={20} color="white" />
                        <Text style={styles.addBtnText}>{isSaving ? msg('Ekleniyor…') : msg('Planlarıma ekle')}</Text>
                    </Pressable>
                </View>
            </SafeAreaView>
        </View>
    );
}

/* ─────────────────────────── styles ────────────────────────── */

const styles = StyleSheet.create({
    root: { flex: 1, backgroundColor: Colors.canvas },
    center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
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
        fontSize: 18,
        fontWeight: 'bold',
        fontFamily: 'Outfit_700Bold',
        flex: 1,
        textAlign: 'center',
        marginHorizontal: 8,
    },
    /* hero */
    heroCard: {
        gap: 14,
        marginHorizontal: 16,
        marginBottom: 24,
        backgroundColor: Colors.surface,
        borderWidth: 1,
        borderColor: Colors.line,
        borderRadius: 18,
        padding: 16,
    },
    heroImage: { height: 164, width: '100%', borderRadius: 14 },
    heroTagRow: { flexDirection: 'row', gap: 6, marginBottom: 8 },
    tag: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        borderRadius: 8,
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderWidth: 1,
    },
    tagText: { fontSize: 11, fontFamily: 'Outfit_600SemiBold' },
    tagTextDim: {
        fontSize: 11,
        fontFamily: 'Outfit_500Medium',
        color: Colors.muted,
    },
    heroDesc: {
        color: Colors.muted,
        fontSize: 13,
        fontFamily: 'Outfit_400Regular',
        lineHeight: 19,
    },
    /* section header */
    sectionHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 20,
        marginBottom: 10,
    },
    sectionLabel: {
        color: Colors.muted,
        fontSize: 11,
        fontFamily: 'Outfit_600SemiBold',
        letterSpacing: 1,
        textTransform: 'uppercase',
    },
    sectionCount: {
        color: Colors.muted,
        fontSize: 12,
        fontFamily: 'Outfit_500Medium',
    },
    /* session card */
    sessionCard: {
        marginHorizontal: 16,
        marginBottom: 12,
        backgroundColor: Colors.surface,
        borderWidth: 1,
        borderColor: Colors.line,
        borderRadius: 16,
        overflow: 'hidden',
    },
    sessionHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        paddingHorizontal: 14,
        paddingVertical: 12,
        borderBottomWidth: 1,
        borderBottomColor: Colors.line,
    },
    sessionNum: {
        width: 26,
        height: 26,
        borderRadius: 8,
        alignItems: 'center',
        justifyContent: 'center',
    },
    sessionNumText: {
        fontSize: 12,
        fontFamily: 'Outfit_700Bold',
    },
    sessionName: {
        flex: 1,
        color: Colors.ink,
        fontSize: 15,
        fontFamily: 'Outfit_600SemiBold',
    },
    sessionExCount: {
        color: Colors.muted,
        fontSize: 12,
        fontFamily: 'Outfit_500Medium',
    },
    /* exercise row */
    exerciseRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 14,
        paddingVertical: 10,
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: Colors.line,
    },
    exerciseName: {
        flex: 1,
        color: Colors.muted,
        fontSize: 14,
        fontFamily: 'Outfit_400Regular',
        marginRight: 8,
    },
    exerciseSets: {
        color: Colors.muted,
        fontSize: 13,
        fontFamily: 'Outfit_600SemiBold',
    },
    /* bottom bar */
    bottomBar: {
        position: 'absolute',
        bottom: 0,
        left: 0,
        right: 0,
        paddingHorizontal: 16,
        paddingBottom: 24,
        paddingTop: 12,
        backgroundColor: Colors.canvas,
    },
    addBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        borderRadius: 999,
        paddingVertical: 15,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 8,
        elevation: 6,
    },
    addBtnText: {
        color: 'white',
        fontSize: 16,
        fontFamily: 'Outfit_700Bold',
    },
    /* error state */
    emptyText: {
        color: Colors.muted,
        fontSize: 15,
        fontFamily: 'Outfit_500Medium',
        marginBottom: 16,
    },
    backBtn: {
        backgroundColor: Colors.brand,
        paddingHorizontal: 24,
        paddingVertical: 10,
        borderRadius: 12,
    },
    backBtnText: {
        color: Colors.ink,
        fontSize: 15,
        fontWeight: '600',
        fontFamily: 'Outfit_600SemiBold',
    },
});
