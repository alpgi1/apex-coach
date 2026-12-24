import { countLabel, msg } from '../../src/i18n/language';
import { useLanguage } from '../../src/i18n/useLanguage';
import { settleRest } from '../../src/utils/finalizeWorkout';
import { editEntry } from '../../src/utils/workoutClock';
import { owner } from '../../src/services/storage/database';
import { activityMetrics, convertLoad, displayLoad } from '../../src/utils/setEntry';
import { Photos, planCovers } from '../../src/constants/photos';
import { canUsePair } from '../../src/utils/setEntry';
import { useWorkoutStore } from '../../src/store/workoutStore';
import { Colors } from '../../src/constants/theme';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
    Modal,
    Keyboard,
    Alert,
    Image,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    View,
} from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import AnimatedBackground from '../../src/components/layout/AnimatedBackground';

import DraggableExerciseList from '../../src/components/workout/DraggableExerciseList';
import { type SetRowDraft } from '../../src/components/workout/ExerciseCard';
import ExercisePickerModal from '../../src/components/workout/ExercisePickerModal';
import StartWorkoutModal from '../../src/components/workout/StartWorkoutModal';
import RestTimer from '../../src/components/workout/RestTimer';
import { useProgressiveOverload } from '../../src/hooks/useProgressiveOverload';
import { useWorkoutSession } from '../../src/hooks/useWorkoutSession';
import { getExerciseById } from '../../src/services/storage/exerciseStorage';
import {
    getAllTemplates,
    getTemplateById,
    deleteTemplate as deleteTemplateLocal,
} from '../../src/services/storage/templateStorage';
import { FEATURED_PLANS } from '../../src/data/featuredPlans';
import { saveDraft, getWeeklyWorkoutCount } from '../../src/services/storage/workoutStorage';
import { useUserStore } from '../../src/store/userStore';
import { ExerciseMetadata } from '../../src/types/exercise.types';
import { WorkoutSet, WorkoutTemplate } from '../../src/types/workout.types';
import { formatTimer } from '../../src/utils/formatters';

/* ──────────────────────── main screen ─────────────────────────── */

export default function WorkoutScreen() {
    useLanguage();
    const router = useRouter();
    const {
        activeSession,
        draftError,
        isWorkoutActive,
        startWorkout,
        addExercise,
        addWarmupSet,
        addDropSet,
        addEmptySets,
        confirmSet,
        removeSet,
        removeLog,
        finishWorkout,
        setSessionNotes,
        reorderLogs,
    } = useWorkoutSession();

    const { suggestion, fetchSuggestion } = useProgressiveOverload();
    const { targetRIR } = useUserStore();

    /* ── inactive: templates + history ────────────────────────── */
    const historyRevision = useWorkoutStore((s) => s.historyRevision);
    const [inactiveTemplates, setInactiveTemplates] = useState<WorkoutTemplate[]>([]);
    const [weeklyCount, setWeeklyCount] = useState(0);
    const [isStartModalVisible, setIsStartModalVisible] = useState(false);

    useFocusEffect(
        useCallback(() => {
            let live = true;
            if (!isWorkoutActive) {
                getAllTemplates()
                    .then((templates) => {
                        if (live) setInactiveTemplates(templates);
                    })
                    .catch(() => {
                        if (live) Alert.alert(msg('Planlara erişilemedi.'));
                    });
                getWeeklyWorkoutCount()
                    .then((count) => {
                        if (live) setWeeklyCount(count);
                    })
                    .catch(() => {
                        if (live) setWeeklyCount(0);
                    });
            }
            return () => {
                live = false;
            };
        }, [isWorkoutActive, historyRevision]),
    );

    const planChanged = async () => {
        const account = owner;
        try {
            const plans = await getAllTemplates();
            if (account !== owner) return;
            setInactiveTemplates(plans);
            Alert.alert(
                msg('Plan değişti'),
                msg('Plan güncellenmiş veya silinmiş. Güncel listeyi kontrol edip tekrar dene.'),
            );
        } catch {
            if (account === owner) Alert.alert(msg('Plan değişti'), msg('Planlar yenilenemedi. Tekrar dene.'));
        }
    };
    const handleWorkoutStart = async (workoutName: string, template?: WorkoutTemplate) => {
        const initialOwner = owner;
        try {
            if (template) {
                const loaded = await Promise.all(
                    template.exercises.map((te) => getExerciseById(te.exerciseId)),
                );
                if (initialOwner !== owner) return;
                const current = await getTemplateById(template.id);
                if (initialOwner !== owner) return;
                if (!current || current.updatedAt !== template.updatedAt) {
                    await planChanged();
                    return;
                }
                if (loaded.some((ex) => !ex)) {
                    Alert.alert(msg('Plana ait bir hareket yüklenemedi. Kataloğu eşitleyip tekrar dene.'));
                    return;
                }
                const newMap: Record<string, ExerciseMetadata> = {};
                for (const ex of loaded) {
                    if (ex) newMap[ex.id] = ex;
                }
                setExerciseMap((prev) => ({ ...prev, ...newMap }));
            }
            if (startWorkout(workoutName, template)) setIsStartModalVisible(false);
        } catch {
            Alert.alert(msg('Antrenman başlatılamadı.'), msg('Hareketleri yükleyemedik. Tekrar dene.'));
        }
    };

    const handleInactiveDeleteTemplate = ({ id, updatedAt }: WorkoutTemplate) => {
        const account = owner;
        Alert.alert(msg('Plan silinsin mi?'), msg('Bu planı bir daha kullanamazsın.'), [
            { text: msg('Vazgeç'), style: 'cancel' },
            {
                text: msg('Sil'),
                style: 'destructive',
                onPress: async () => {
                    try {
                        if (account !== owner) return;
                        await deleteTemplateLocal(id, updatedAt);
                    } catch (error) {
                        if (account !== owner) return;
                        if (error instanceof Error && error.message.includes(msg('Plan değişti'))) {
                            await planChanged();
                            return;
                        }
                        Alert.alert(msg('Plan silinemedi.'));
                        return;
                    }
                    if (account === owner)
                        setInactiveTemplates((prev) =>
                            prev.filter((t) => t.id !== id || t.updatedAt !== updatedAt),
                        );
                },
            },
        ]);
    };

    /* ── timer ────────────────────────────────────────────────── */
    const [elapsed, setElapsed] = useState<number>(0);

    const startTime = activeSession?.startTime;
    useEffect(() => {
        if (!isWorkoutActive || !startTime) {
            setElapsed(0);
            return;
        }

        const start = new Date(startTime).getTime();
        setElapsed(Math.max(0, Math.floor((Date.now() - start) / 1000)));

        const id = setInterval(() => {
            setElapsed(Math.max(0, Math.floor((Date.now() - start) / 1000)));
        }, 1000);

        return () => clearInterval(id);
    }, [isWorkoutActive, startTime]);

    /* ── expanded exercise state ──────────────────────────────── */
    const [expandedLogId, setExpandedLogId] = useState<string | null>(null);
    const [isPickerVisible, setIsPickerVisible] = useState<boolean>(false);
    const [exerciseMap, setExerciseMap] = useState<Record<string, ExerciseMetadata>>({});

    const expandedLog = activeSession?.logs.find((l) => l.id === expandedLogId) ?? null;

    /* ── auto-expand first exercise on session start ──────────── */
    useEffect(() => {
        if (activeSession?.logs.length && !activeSession.logs.some((log) => log.id === expandedLogId)) {
            setExpandedLogId(activeSession.logs[0].id);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [activeSession?.id, activeSession?.logs.length]);

    /* ── auto-scroll to expanded card ─────────────────────────── */
    const scrollRef = useRef<ScrollView>(null);
    const cardPositions = useRef<Record<string, number>>({});

    useEffect(() => {
        if (expandedLogId && cardPositions.current[expandedLogId] != null) {
            const timeout = setTimeout(() => {
                scrollRef.current?.scrollTo({
                    y: cardPositions.current[expandedLogId!],
                    animated: true,
                });
            }, 50);
            return () => clearTimeout(timeout);
        }
    }, [expandedLogId]);

    /* ── draft inputs per set (keyed by set.id) ─────────────── */
    const unit = activeSession?.unit ?? 'KG';
    const summary = activityMetrics(activeSession, elapsed, unit);
    const perHandByLog = useMemo(
        () => Object.fromEntries((activeSession?.logs ?? []).map((l) => [l.id, !!l.perHand])),
        [activeSession?.logs],
    );
    useEffect(() => {
        if (isWorkoutActive) return;

        setExpandedLogId(null);
        setExerciseMap({});
        setIsPickerVisible(false);
        setIsFinishModalVisible(false);
        cardPositions.current = {};
    }, [isWorkoutActive]);

    const seeds = useMemo(() => {
        const initial: Record<string, SetRowDraft> = {};
        for (const log of activeSession?.logs ?? []) {
            const divisor = perHandByLog[log.id] ? 2 : 1;
            for (const s of log.sets) {
                const m = s.metric,
                    seconds = m?.durationSec ?? 0;
                const kg = m?.assistanceKg ?? s.weightKg;
                initial[s.id] = s.entry ?? {
                    minutes: m?.kind === 'cardio' ? String(Math.floor(seconds / 60)) : '',
                    seconds: seconds ? String(m?.kind === 'cardio' ? seconds % 60 : seconds) : '',
                    distance: m?.distanceM ? String(m.distanceM / (m.kind === 'cardio' ? 1000 : 1)) : '',
                    right: m?.rightReps != null ? String(m.rightReps) : '',
                    rounds: m?.rounds ? String(m.rounds) : '',
                    weight:
                        kg > 0
                            ? divisor === 2
                                ? (convertLoad(displayLoad(kg, unit), true, unit) ?? '')
                                : displayLoad(kg, unit)
                            : '',
                    reps: m?.leftReps != null ? String(m.leftReps) : s.reps > 0 ? String(s.reps) : '',
                    rpe: s.rpe != null ? String(s.rpe) : '',
                };
            }
        }
        return initial;
    }, [activeSession?.logs, perHandByLog, unit]);

    const getDraft = (s: WorkoutSet): SetRowDraft => s.entry ?? seeds[s.id];
    const updateDraft = (setId: string, field: keyof SetRowDraft, value: string) => {
        const state = useWorkoutStore.getState();
        for (const log of state.activeSession?.logs ?? []) {
            const set = log.sets.find((s) => s.id === setId);
            if (set) {
                state.updateSet(log.id, editEntry(set, seeds[setId], field, value));
                break;
            }
        }
    };

    const exerciseIds = activeSession?.logs.map((log) => log.exerciseId).join(',');
    /* ── load missing exercise metadata (e.g. from template) ─── */
    useEffect(() => {
        if (!activeSession) return;
        const account = owner;
        const loadMissingMeta = async () => {
            for (const log of activeSession.logs) {
                if (!exerciseMap[log.exerciseId]) {
                    const ex = await getExerciseById(log.exerciseId).catch(() => null);
                    if (account !== owner) return;
                    if (ex) {
                        setExerciseMap((prev) => ({ ...prev, [ex.id]: ex }));
                    }
                }
            }
        };
        loadMissingMeta();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [activeSession?.id, exerciseIds]);

    const station = expandedLog?.station?.trim() ?? '';
    const [advicePending, setAdvicePending] = useState(false);
    useEffect(() => {
        if (!expandedLog) return;
        let live = true;
        setAdvicePending(true);
        const timer = setTimeout(
            () => {
                fetchSuggestion(
                    expandedLog.exerciseId,
                    expandedLog.target?.targetRpe ?? 10 - targetRIR,
                    unit,
                    expandedLog.target,
                    station,
                ).finally(() => {
                    if (live) setAdvicePending(false);
                });
            },
            station ? 250 : 0,
        );
        return () => {
            live = false;
            clearTimeout(timer);
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [expandedLog?.id, expandedLog?.exerciseId, targetRIR, unit, station]);

    /* ── handlers ────────────────────────────────────────────── */
    const handleExerciseSelect = (exercise: ExerciseMetadata) => {
        const newLogId = addExercise(exercise.id, undefined, canUsePair(exercise));
        setExerciseMap((prev) => ({ ...prev, [exercise.id]: exercise }));

        setExpandedLogId(newLogId);
    };

    const [isFinishModalVisible, setIsFinishModalVisible] = useState<boolean>(false);
    const modalOpacity = useSharedValue(0);
    const modalScale = useSharedValue(0.9);

    const animatedOverlayStyle = useAnimatedStyle(() => ({
        opacity: modalOpacity.value,
    }));
    const animatedCardStyle = useAnimatedStyle(() => ({
        transform: [{ scale: modalScale.value }],
        opacity: modalOpacity.value,
    }));

    useEffect(() => {
        if (isFinishModalVisible) {
            modalOpacity.value = withTiming(1, { duration: 200 });
            modalScale.value = withTiming(1, { duration: 200 });
        } else {
            modalOpacity.value = withTiming(0, { duration: 150 });
            modalScale.value = withTiming(0.9, { duration: 150 });
        }
    }, [isFinishModalVisible]);

    const completedCount =
        activeSession?.logs.reduce(
            (total, log) => total + log.sets.filter((set) => set.isCompleted).length,
            0,
        ) ?? 0;
    const incomplete = (activeSession?.logs.flatMap((log) => log.sets) ?? []).filter((s) => !s.isCompleted);
    const planned =
        (activeSession?.logs ?? []).reduce((n, l) => n + (l.target?.targetSets ?? 0), 0) +
        (activeSession?.skipped ?? []).reduce((n, t) => n + t.targetSets, 0);
    const achieved = (activeSession?.logs ?? []).reduce(
        (n, l) =>
            n +
            Math.min(
                l.target?.targetSets ?? 0,
                l.sets.filter((s) => s.isCompleted && s.setType === 'WORKING').length,
            ),
        0,
    );
    const [saving, setSaving] = useState(false);
    const savingRef = useRef(false);
    const handleFinish = async () => {
        if (savingRef.current) return;
        savingRef.current = true;
        setSaving(true);
        try {
            if (!completedCount) {
                await saveDraft(null);
                if (useWorkoutStore.getState().activeSession?.id !== activeSession?.id) return;
                useWorkoutStore.getState().clearSession();
            } else {
                await finishWorkout();
                Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
            }
            setIsFinishModalVisible(false);
            router.replace('/(tabs)');
        } catch {
            Alert.alert(msg('İşlem başarısız'), msg('Antrenman açık kaldı. Tekrar dene.'));
        } finally {
            savingRef.current = false;
            setSaving(false);
        }
    };
    /* ══════════════════ NO ACTIVE SESSION STATE ══════════════ */
    if (!isWorkoutActive || !activeSession) {
        return (
            <View style={styles.root}>
                <AnimatedBackground />
                <SafeAreaView edges={['top']} style={{ flex: 1 }}>
                    {/* ── HEADER ── */}
                    <View style={styles.inactiveHeader}>
                        <View>
                            <Text style={styles.inactiveTitle}>{msg('Antrenman')}</Text>
                            {weeklyCount > 0 && (
                                <View style={styles.weeklyStrip}>
                                    <Ionicons name="flame" size={12} color={Colors.brand} />
                                    <Text style={styles.weeklyStripText}>{msg('Bu hafta')} {countLabel(weeklyCount, 'antrenman')}</Text>
                                </View>
                            )}
                        </View>
                        <Pressable
                            accessibilityRole="button"
                            onPress={() => router.push('/template/create' as any)}
                            style={styles.inactiveNewBtn}
                            className="active:opacity-70"
                        >
                            <Ionicons name="add" size={16} color={Colors.brand} />
                            <Text style={styles.inactiveNewBtnText}>{msg('Yeni plan')}</Text>
                        </Pressable>
                    </View>

                    <ScrollView
                        showsVerticalScrollIndicator={false}
                        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 28 }}
                    >
                        <Pressable
                            accessibilityRole="button"
                            onPress={() => setIsStartModalVisible(true)}
                            style={styles.startCard}
                        >
                            <Image source={Photos.dumbbell} style={styles.object} resizeMode="contain" />
                            <View style={{ width: '68%' }}>
                                <Text style={styles.startTitle}>{msg('Serbest antrenman')}</Text>
                                <Text style={styles.planCardSub}>{msg('Hareketleri kendin seç.')}</Text>
                                <View
                                    style={[
                                        styles.planStartBtn,
                                        {
                                            alignSelf: 'flex-start',
                                            marginTop: 18,
                                            paddingVertical: 12,
                                            paddingHorizontal: 22,
                                        },
                                    ]}
                                >
                                    <Ionicons name="play" size={14} color={Colors.surface} />
                                    <Text style={styles.planStartBtnText}>{msg('Başla')}</Text>
                                </View>
                            </View>
                        </Pressable>
                        <Text style={styles.inactiveSectionLabel}>{msg('Planlarım')}</Text>
                        {inactiveTemplates.length === 0 ? (
                            <Pressable
                                accessibilityRole="button"
                                onPress={() => router.push('/template/create')}
                                style={[styles.inactiveCard, styles.inactiveRow]}
                            >
                                <View style={[styles.inactiveIcon, { backgroundColor: Colors.tint }]}>
                                    <Ionicons name="add" size={22} color={Colors.brand} />
                                </View>
                                <Text style={styles.inactiveRowLabel}>{msg('İlk planını oluştur')}</Text>
                                <Ionicons name="chevron-forward" size={18} color={Colors.muted} />
                            </Pressable>
                        ) : (
                            inactiveTemplates.map((template) => (
                                <View key={template.id} style={styles.planCard}>
                                    <Pressable
                                        accessibilityRole="button"
                                        accessibilityLabel={template.name + ' ' + msg('planını aç')}
                                        onPress={() =>
                                            router.push({
                                                pathname: '/template/[templateId]',
                                                params: { templateId: template.id },
                                            })
                                        }
                                        style={{
                                            flexGrow: 1,
                                            flexBasis: 100,
                                            minHeight: 48,
                                            justifyContent: 'center',
                                        }}
                                        className="active:opacity-90"
                                    >
                                        <Text style={styles.planCardName}>{template.name}</Text>
                                        <Text style={styles.planCardSub}>
                                            {countLabel(template.exercises.length, 'hareket')}
                                        </Text>
                                    </Pressable>
                                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                                        <Pressable
                                            accessibilityRole="button"
                                            accessibilityLabel={template.name + ' ' + msg('planına başla')}
                                            onPress={() => handleWorkoutStart(template.name, template)}
                                            style={styles.planStartBtn}
                                            className="active:opacity-70"
                                        >
                                            <Ionicons name="play" size={14} color="#FFFFFF" />
                                            <Text style={styles.planStartBtnText}>{msg('Başla')}</Text>
                                        </Pressable>
                                        <Pressable
                                            accessibilityRole="button"
                                            accessibilityLabel={template.name + ' ' + msg('planını sil')}
                                            onPress={() => handleInactiveDeleteTemplate(template)}
                                            style={{
                                                width: 48,
                                                height: 48,
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                            }}
                                            className="active:opacity-70"
                                        >
                                            <Ionicons name="trash-outline" size={16} color={Colors.negative} />
                                        </Pressable>
                                    </View>
                                </View>
                            ))
                        )}

                        {/* ── PROGRAMS ── */}
                        <Text style={[styles.inactiveSectionLabel, { marginTop: 20, marginBottom: 10 }]}>
                            {msg('Hazır programlar')}
                        </Text>
                        <ScrollView
                            horizontal
                            showsHorizontalScrollIndicator={false}
                            contentContainerStyle={{ gap: 10, paddingRight: 16 }}
                            style={{ marginHorizontal: -16, paddingLeft: 16, marginBottom: 20 }}
                        >
                            {FEATURED_PLANS.map((plan) => (
                                <Pressable
                                    accessibilityRole="button"
                                    key={plan.id}
                                    onPress={() => router.push(`/featured-plan/${plan.id}` as any)}
                                    style={styles.programCard}
                                    className="active:opacity-80"
                                >
                                    <Image
                                        source={planCovers[plan.id] ?? Photos.rack}
                                        style={{ width: '100%', height: 108 }}
                                    />
                                    <View style={{ padding: 12, gap: 6 }}>
                                        <Text style={styles.programName}>{plan.name}</Text>
                                        <Text style={styles.programDays}>{msg('Haftada $0 gün', plan.daysPerWeek)}</Text>
                                        <View style={styles.programTag}>
                                            <Text style={styles.programTagText}>{plan.tag}</Text>
                                        </View>
                                    </View>
                                </Pressable>
                            ))}
                        </ScrollView>

                        {/* ── EXPLORE ── */}
                        <Text style={[styles.inactiveSectionLabel, { marginTop: 0, marginBottom: 10 }]}>
                            {msg('Keşfet')}
                        </Text>
                        <View style={styles.inactiveCard}>
                            <Pressable
                                accessibilityRole="button"
                                onPress={() => router.push('/exercises' as any)}
                                style={styles.inactiveRow}
                                className="active:opacity-70"
                            >
                                <View
                                    style={[styles.inactiveIcon, { backgroundColor: 'rgba(64,83,223,0.12)' }]}
                                >
                                    <Ionicons name="fitness-outline" size={20} color={Colors.brand} />
                                </View>
                                <Text style={styles.inactiveRowLabel}>{msg('Hareket kütüphanesi')}</Text>
                                <Ionicons name="chevron-forward" size={18} color={Colors.muted} />
                            </Pressable>
                        </View>
                    </ScrollView>
                </SafeAreaView>

                <StartWorkoutModal
                    isVisible={isStartModalVisible}
                    onClose={() => setIsStartModalVisible(false)}
                    onStart={handleWorkoutStart}
                />
            </View>
        );
    }

    /* ═══════════════════ ACTIVE SESSION UI ═══════════════════ */
    return (
        <View style={styles.root}>
            {/* ── BACKGROUND MESH ───────────────────────────── */}
            <AnimatedBackground />

            {/* ── CONTENT ───────────────────────────────────── */}
            <SafeAreaView edges={['top']} style={{ flex: 1, flexDirection: 'column' }}>
                {/* ── SECTION 1 — TOP BAR ───────────────────────── */}
                <View className="flex-row items-center justify-between px-4 py-3">
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={msg('Bugüne dön')}
                        onPress={() => router.navigate('/(tabs)')}
                        style={styles.iconBtn}
                    >
                        <Ionicons name="chevron-back" size={22} color={Colors.ink} />
                    </Pressable>
                    <View style={{ flex: 1, marginLeft: 12 }}>
                        <Text
                            style={{
                                color: Colors.brand,
                                fontFamily: 'Outfit_600SemiBold',
                                fontSize: 11,
                                letterSpacing: 1,
                            }}
                        >
                            {msg('ANTRENMAN')}
                        </Text>
                        <Text style={styles.startTitle} numberOfLines={2} adjustsFontSizeToFit>
                            {activeSession.name}
                        </Text>
                    </View>
                    <Pressable
                        accessibilityRole="button"
                        onPress={() => {
                            Keyboard.dismiss();
                            setIsFinishModalVisible(true);
                        }}
                        style={styles.planStartBtn}
                    >
                        <Text style={styles.planStartBtnText}>{msg('Bitir')}</Text>
                    </Pressable>
                </View>

                <ScrollView
                    ref={scrollRef}
                    className="flex-1"
                    contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 10 }}
                    showsVerticalScrollIndicator={false}
                    automaticallyAdjustKeyboardInsets
                    keyboardShouldPersistTaps="handled"
                    keyboardDismissMode="interactive"
                >
                    {draftError && (
                        <Text accessibilityRole="alert" style={{ color: Colors.negative }}>
                            {msg('Taslak diske yazılamadı. Uygulamayı kapatmadan kaydet.')}
                        </Text>
                    )}
                    <View style={styles.metrics}>
                        {[
                            [summary.onlyTime ? msg('Aktif süre') : msg('Süre'), formatTimer(summary.duration)],
                            [summary.label, summary.value],
                            [msg('Biten set'), String(completedCount)],
                        ].map(([label, value]) => (
                            <View key={label} style={{ alignItems: 'center', flex: 1 }}>
                                <Text style={styles.planCardSub}>{label}</Text>
                                <Text numberOfLines={1} adjustsFontSizeToFit style={styles.metric}>
                                    {value}
                                </Text>
                            </View>
                        ))}
                    </View>

                    {!activeSession.logs.length && (
                        <Pressable
                            accessibilityRole="button"
                            onPress={() => setIsPickerVisible(true)}
                            style={styles.inactiveCard}
                        >
                            <Image
                                source={Photos.rack}
                                style={{ height: 164, borderRadius: 14, marginBottom: 12, width: '100%' }}
                            />
                            <Text style={styles.planCardName}>{msg('İlk hareketini seç')}</Text>
                            <Text style={styles.planCardSub}>{msg('Hareket adına veya kas grubuna göre ara.')}</Text>
                        </Pressable>
                    )}

                    {/* ── SECTION 3 — EXERCISE LIST ────────────────── */}
                    <DraggableExerciseList
                        logs={activeSession.logs}
                        expandedLogId={expandedLogId}
                        exerciseMap={exerciseMap}
                        suggestion={advicePending ? null : suggestion}
                        cardPositions={cardPositions}
                        getDraft={getDraft}
                        updateDraft={updateDraft}
                        perHandByLog={perHandByLog}
                        completeSet={confirmSet}
                        removeSet={removeSet}
                        addWarmupSet={addWarmupSet}
                        addDropSet={addDropSet}
                        addEmptySets={addEmptySets}
                        onExpand={(id) => setExpandedLogId(id)}
                        onCollapse={() => setExpandedLogId(null)}
                        onReorder={reorderLogs}
                        onRemoveLog={removeLog}
                    />

                    {/* ── Session Notes ─────────────────────────── */}
                    <View className="mt-3 mb-2 rounded-2xl border border-line bg-surface p-4">
                        <View className="flex-row items-center mb-2">
                            <Ionicons
                                name="pencil-outline"
                                size={14}
                                color={Colors.muted}
                                style={{ marginRight: 6 }}
                            />
                            <Text className="text-muted text-xs font-outfit-semibold tracking-widest">
                                {msg('ANTRENMAN NOTU')}
                            </Text>
                        </View>
                        <TextInput
                            multiline
                            accessibilityLabel={msg('Antrenman notu')}
                            maxLength={2000}
                            placeholder={msg('Bugün nasıl hissettin?')}
                            placeholderTextColor={Colors.muted}
                            value={activeSession.notes ?? ''}
                            onChangeText={setSessionNotes}
                            style={styles.notesInput}
                        />
                    </View>
                </ScrollView>
            </SafeAreaView>

            {/* ── REST TIMER ──────────────────────────────────── */}
            <View style={{ marginHorizontal: 16 }}>
                {activeSession.resting && (
                    <RestTimer
                        rest={activeSession.resting}
                        onDismiss={() => {
                            const current = useWorkoutStore.getState().activeSession;
                            if (current && current.resting === activeSession.resting)
                                useWorkoutStore.setState({ activeSession: settleRest(current, Date.now()) });
                        }}
                    />
                )}
            </View>

            <View style={styles.bottomBar}>
                <Pressable
                    accessibilityRole="button"
                    onPress={() => setIsPickerVisible(true)}
                    style={styles.finishBtn}
                    className="flex-1 active:opacity-80"
                >
                    <Ionicons name="add" size={21} color={Colors.surface} style={{ marginRight: 6 }} />
                    <Text className="text-white font-outfit-semibold text-base">{msg('Hareket ekle')}</Text>
                </Pressable>
            </View>

            {/* ── FINISH CONFIRMATION MODAL ──────────────────── */}
            <Modal
                transparent
                visible={isFinishModalVisible}
                onRequestClose={() => {
                    if (!savingRef.current) setIsFinishModalVisible(false);
                }}
            >
                <Animated.View style={[StyleSheet.absoluteFill, styles.modalOverlay, animatedOverlayStyle]}>
                    <ScrollView
                        style={{ width: '100%', flexGrow: 0 }}
                        contentContainerStyle={{ alignItems: 'center' }}
                    >
                        <Animated.View style={[styles.modalCard, animatedCardStyle]}>
                            <Ionicons name="flag" size={32} color={Colors.brand} style={{ marginBottom: 12 }} />
                            <Text className="text-ink text-xl font-bold mb-1">{msg('Antrenman bitsin mi?')}</Text>
                            <Text className="text-muted text-sm mb-1 text-center">
                                {completedCount
                                    ? msg('Sadece onayladığın $0 set kaydedilecek.', completedCount)
                                    : msg('Henüz bir seti onaylamadın. Çıkarsan girdiklerin silinecek.')}
                            </Text>
                            {planned > 0 && (
                                <Text className="text-ink text-sm text-center">
                                    {msg('Plan ·')} {achieved} / {planned} {msg('çalışma seti')}
                                </Text>
                            )}
                            {completedCount > 0 && incomplete.length > 0 && (
                                <Text className="text-muted text-sm text-center">
                                    {countLabel(incomplete.length, 'taslak kaydedilmeyecek.')}
                                </Text>
                            )}
                            {incomplete.some((s) => s.clockStarted != null) && (
                                <Text accessibilityRole="alert" className="text-ink text-sm">
                                    {msg('Çalışan sayaç var. Süreyi korumak için önce seti onayla.')}
                                </Text>
                            )}
                            <View className="flex-row flex-wrap gap-6 mt-2 mb-6">
                                <View className="items-center">
                                    <Text className="text-brand text-lg font-bold">
                                        {formatTimer(summary.duration)}
                                    </Text>
                                    <Text className="text-muted text-xs mt-0.5">
                                        {summary.onlyTime ? msg('Aktif süre') : msg('Süre')}
                                    </Text>
                                </View>
                                <View className="items-center">
                                    <Text className="text-brand text-lg font-bold">{summary.value}</Text>
                                    <Text className="text-muted text-xs mt-0.5">{summary.label}</Text>
                                </View>
                            </View>
                            <Pressable
                                accessibilityRole="button"
                                onPress={handleFinish}
                                disabled={saving}
                                style={styles.finishBtn}
                                className="w-full active:opacity-80 mb-3"
                            >
                                <Ionicons
                                    name="checkmark-circle-outline"
                                    size={18}
                                    color="white"
                                    style={{ marginRight: 6 }}
                                />
                                <Text className="text-white font-bold text-base">
                                    {saving ? msg('Kaydediliyor…') : completedCount ? msg('Kaydet') : msg('Kaydetmeden çık')}
                                </Text>
                            </Pressable>
                            <Pressable
                                accessibilityRole="button"
                                onPress={() => setIsFinishModalVisible(false)}
                                disabled={saving}
                                style={styles.continueBtn}
                                className="w-full active:opacity-70"
                            >
                                <Text className="text-ink font-semibold text-base">{msg('Devam et')}</Text>
                            </Pressable>
                        </Animated.View>
                    </ScrollView>
                </Animated.View>
            </Modal>

            {/* ── EXERCISE PICKER MODAL ──────────────────────── */}
            <ExercisePickerModal
                isVisible={isPickerVisible}
                onClose={() => setIsPickerVisible(false)}
                onSelectExercise={handleExerciseSelect}
            />
        </View>
    );
}

const styles = StyleSheet.create({
    root: {
        flex: 1,
        backgroundColor: Colors.canvas,
    },
    /* ── inactive state ── */
    inactiveHeader: {
        paddingHorizontal: 20,
        paddingTop: 20,
        paddingBottom: 16,
        flexDirection: 'row',
        alignItems: 'flex-start',
        justifyContent: 'space-between',
    },
    inactiveTitle: {
        color: Colors.ink,
        fontSize: 28,
        fontFamily: 'Outfit_700Bold',
        marginBottom: 6,
    },
    weeklyStrip: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
    },
    weeklyStripText: {
        color: Colors.muted,
        fontSize: 12,
        fontFamily: 'Outfit_500Medium',
    },
    inactiveNewBtn: {
        minHeight: 48,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        borderWidth: 1,
        borderColor: 'rgba(64,83,223,0.35)',
        borderRadius: 20,
        paddingHorizontal: 12,
        paddingVertical: 6,
        marginTop: 6,
    },
    inactiveNewBtnText: {
        color: Colors.brand,
        fontSize: 13,
        fontFamily: 'Outfit_600SemiBold',
    },
    startCard: {
        marginBottom: 22,
        borderRadius: 24,
        padding: 20,
        flexDirection: 'row',
        overflow: 'hidden',
        backgroundColor: Colors.tint,
        alignItems: 'center',
    },
    object: { width: '40%', height: '100%', position: 'absolute', right: 0 },
    startTitle: {
        color: Colors.ink,
        fontSize: 21,
        fontFamily: 'Outfit_700Bold',
        letterSpacing: -0.6,
        marginBottom: 4,
    },
    planCard: {
        flexWrap: 'wrap',
        gap: 6,
        backgroundColor: Colors.surface,
        borderWidth: 1,
        borderColor: Colors.line,
        borderRadius: 16,
        paddingHorizontal: 16,
        paddingVertical: 16,
        marginBottom: 10,
        flexDirection: 'row',
        alignItems: 'center',
    },
    planCardName: {
        color: Colors.ink,
        fontSize: 17,
        fontFamily: 'Outfit_600SemiBold',
        marginBottom: 4,
    },
    planCardSub: {
        color: Colors.muted,
        fontSize: 13,
        fontFamily: 'Outfit_400Regular',
    },
    planStartBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
        backgroundColor: Colors.brand,
        borderRadius: 20,
        paddingHorizontal: 14,
        minHeight: 48,
        justifyContent: 'center',
    },
    planStartBtnText: {
        color: '#FFFFFF',
        fontSize: 13,
        fontFamily: 'Outfit_700Bold',
    },
    inactiveCard: {
        backgroundColor: Colors.surface,
        borderWidth: 1,
        borderColor: Colors.line,
        borderRadius: 16,
        paddingHorizontal: 16,
        paddingVertical: 12,
        marginBottom: 12,
    },
    inactiveSectionLabel: {
        color: Colors.ink,
        fontSize: 20,
        fontFamily: 'Outfit_700Bold',
        letterSpacing: -0.5,
        marginBottom: 10,
    },
    inactiveRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        paddingVertical: 14,
    },
    inactiveIcon: {
        width: 36,
        height: 36,
        borderRadius: 10,
        alignItems: 'center',
        justifyContent: 'center',
    },
    inactiveRowLabel: {
        flex: 1,
        color: Colors.ink,
        fontSize: 15,
        fontFamily: 'Outfit_500Medium',
    },
    programCard: {
        width: 162,
        backgroundColor: Colors.surface,
        borderWidth: 1,
        borderColor: Colors.line,
        borderRadius: 19,
        overflow: 'hidden',
    },
    programName: {
        color: Colors.ink,
        fontSize: 17,
        fontFamily: 'Outfit_600SemiBold',
    },
    programTag: {
        backgroundColor: Colors.tint,
        alignSelf: 'flex-start',
        borderRadius: 12,
        paddingHorizontal: 9,
        paddingVertical: 4,
    },
    programTagText: {
        color: Colors.brand,
        fontSize: 12,
        fontFamily: 'Outfit_600SemiBold',
    },
    programDays: {
        color: Colors.muted,
        fontSize: 13,
        fontFamily: 'Outfit_400Regular',
    },
    iconBtn: {
        width: 48,
        height: 48,
        borderRadius: 24,
        backgroundColor: Colors.soft,
        alignItems: 'center',
        justifyContent: 'center',
    },
    bottomBar: {
        marginHorizontal: 16,
        marginVertical: 12,
        flexDirection: 'row',
        backgroundColor: 'transparent',
    },
    metrics: {
        flexDirection: 'row',
        paddingVertical: 16,
        backgroundColor: Colors.tint,
        borderRadius: 20,
        marginBottom: 16,
        marginTop: 8,
    },
    metric: {
        fontFamily: 'Outfit_700Bold',
        color: Colors.brand,
        fontSize: 21,
        letterSpacing: -0.4,
        marginTop: 4,
    },
    finishBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 999,
        paddingVertical: 14,
        backgroundColor: Colors.brand,
        shadowColor: Colors.brand,
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.16,
        shadowRadius: 14,
        elevation: 8,
    },
    notesInput: {
        color: Colors.ink,
        fontFamily: 'Outfit_400Regular',
        fontSize: 14,
        minHeight: 60,
        textAlignVertical: 'top',
    },
    continueBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 999,
        paddingVertical: 14,
        backgroundColor: Colors.soft,
        borderWidth: 1,
        borderColor: Colors.line,
    },
    modalOverlay: {
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: 'rgba(0,0,0,0.65)',
        zIndex: 99,
    },
    modalCard: {
        width: '90%',
        maxWidth: 460,
        backgroundColor: Colors.surface,
        borderWidth: 1,
        borderColor: Colors.line,
        borderRadius: 24,
        padding: 28,
        alignItems: 'center',
    },
});
