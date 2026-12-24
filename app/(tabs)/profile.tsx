import { countLabel, msg, locale } from '../../src/i18n/language';
import LanguagePicker from '../../src/components/LanguagePicker';
import { useLanguage } from '../../src/i18n/useLanguage';
import Constants from 'expo-constants';
import { listApiKeys } from '../../src/services/api/apiKeyApi';
import { saveAvatar, purgeDeviceData, reconcileDeviceKeys } from '../../src/services/storage/deviceVault';
import * as Notifications from 'expo-notifications';
import SyncIssues from '../../src/components/SyncIssues';
import ReminderSettings from '../../src/components/workout/ReminderSettings';
import { displayLoad } from '../../src/utils/setEntry';
import { useSync, syncNow } from '../../src/services/sync';
import { useWorkoutStore } from '../../src/store/workoutStore';
import { Colors } from '../../src/constants/theme';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import AnimatedBackground from '../../src/components/layout/AnimatedBackground';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import {
    Alert,
    Platform,
    Image,
    Pressable,
    ScrollView,
    StyleSheet,
    Switch,
    Text,
    TextInput,
    View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import db, { clearAllData } from '../../src/services/storage/database';
import { deleteAccount, deletionStatus } from '../../src/services/api/userApi';
import { calculateStreak, STREAK_MILESTONES, StreakResult } from '../../src/services/storage/streakStorage';

import {
    getAllTemplates,
    deleteTemplate as deleteTemplateLocal,
} from '../../src/services/storage/templateStorage';
import { useAuthStore } from '../../src/store/authStore';
import { getWorkoutCount } from '../../src/services/storage/workoutStorage';
import { getWeightHistoryDays, getTodayWeight, logWeight } from '../../src/services/storage/weightStorage';
import { useUserStore } from '../../src/store/userStore';
import { WorkoutTemplate } from '../../src/types/workout.types';
import { WeightLog } from '../../src/types/weight.types';
import WeightLineChart from '../../src/components/charts/WeightLineChart';

export default function ProfileScreen() {
    useLanguage();
    const {
        name,
        weightUnit,
        targetRIR,
        profilePhoto,
        restTimerDuration,
        autoStartRestTimer,
        setName,
        setWeightUnit,
        setTargetRIR,
        setProfilePhoto,
        setRestTimerDuration,
        setAutoStartRestTimer,
    } = useUserStore();
    const { signOut, session, lockAccount } = useAuthStore();
    const account = session?.user.id;
    const currentDb = db;
    const current = () => !!account && currentDb === db && account === useAuthStore.getState().session?.user.id;
    const changing = useRef(false);
    const [processing, setProcessing] = useState(false);
    const [favorites, setFavorites] = useState(0);
    const dirtyWeight = useRef(false);
    const weightUnitAtEdit = useRef(weightUnit);
    const sync = useSync();

    const router = useRouter();
    const [isEditingName, setIsEditingName] = useState<boolean>(false);
    const [draftName, setDraftName] = useState<string>(name);
    const [totalWorkouts, setTotalWorkouts] = useState<number>(0);
    const [templates, setTemplates] = useState<WorkoutTemplate[]>([]);
    const [weightHistory, setWeightHistory] = useState<WeightLog[]>([]);
    const [draftWeight, setDraftWeight] = useState<string>('');
    const [streak, setStreak] = useState<StreakResult | null>(null);

    const inputRef = useRef<TextInput>(null);

    useFocusEffect(
        useCallback(() => {
            getWorkoutCount()
                .then(setTotalWorkouts)
                .catch(() => setTotalWorkouts(0));
            getAllTemplates()
                .then((t) => setTemplates(t))
                .catch(() => setTemplates([]));
            getWeightHistoryDays(90)
                .then((w) => setWeightHistory(w))
                .catch(() => setWeightHistory([]));
            try {
                setFavorites(
                    db.getFirstSync<{ n: number }>(
                        'SELECT COUNT(*) n FROM exercises WHERE favorite=1 AND archived=0',
                    )?.n ?? 0,
                );
            } catch {
                setFavorites(0);
            }
            calculateStreak()
                .then((s) => setStreak(s))
                .catch(() => {});
        }, [weightUnit, sync.last]),
    );

    useFocusEffect(
        useCallback(() => {
            let mounted = true;
            if (weightUnitAtEdit.current !== weightUnit) {
                dirtyWeight.current = false;
                weightUnitAtEdit.current = weightUnit;
            }
            getTodayWeight()
                .then((w) => {
                    if (mounted && !dirtyWeight.current)
                        setDraftWeight(w ? displayLoad(w.weightKg, weightUnit, 2) : '');
                })
                .catch(() => {});
            return () => {
                mounted = false;
            };
        }, [weightUnit, sync.last]),
    );

    const handleLogWeight = async () => {
        if (!/^\d+([.,]\d{1,3})?$/.test(draftWeight.trim())) return Alert.alert(msg('Ölçümü kontrol et.'));
        const kg = Number(
            (Number(draftWeight.replace(',', '.')) * (weightUnit === 'KG' ? 1 : 0.45359237)).toFixed(2),
        );
        if (isNaN(kg) || kg <= 0 || kg > 500) return Alert.alert(msg('Ölçümü kontrol et.'));
        try {
            await logWeight(kg);
            if (!current()) return;
            dirtyWeight.current = false;
        } catch {
            Alert.alert(msg('Ölçüm kaydedilemedi.'));
            return;
        }
        const updated = await getWeightHistoryDays(90).catch(() => []);
        setWeightHistory(updated);
    };

    const handleStartEdit = () => {
        setDraftName(name);
        setIsEditingName(true);
        setTimeout(() => inputRef.current?.focus(), 50);
    };

    const handleConfirmName = () => {
        const trimmed = draftName.trim();
        if (trimmed) setName(trimmed);
        setIsEditingName(false);
    };

    const handleDeleteTemplate = ({ id, updatedAt }: WorkoutTemplate) => {
        Alert.alert(msg('Planı sil'), msg('Bu plan silinsin mi?'), [
            { text: msg('Vazgeç'), style: 'cancel' },
            {
                text: msg('Sil'),
                style: 'destructive',
                onPress: async () => {
                    try {
                        if (!current()) return;
                        await deleteTemplateLocal(id, updatedAt);
                    } catch (error) {
                        if (!current()) return;
                        if (error instanceof Error && error.message.includes(msg('Plan değişti'))) {
                            Alert.alert(msg('Plan değişti'), msg('Son sürümü kontrol edip tekrar dene.'));
                            getAllTemplates()
                                .then(setTemplates)
                                .catch(() => {});
                        } else Alert.alert(msg('Plan silinemedi.'));
                        return;
                    }
                    setTemplates((prev) => prev.filter((t) => t.id !== id));
                },
            },
        ]);
    };

    const handlePickPhoto = async () => {
        if (!account || changing.current) return;
        try {
            const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
            if (!permission.granted) return Alert.alert(msg('Fotoğraf seçmek için galeri izni gerekiyor.'));
            if (!current()) return;
            const result = await ImagePicker.launchImageLibraryAsync({
                mediaTypes: ['images'],
                allowsEditing: true,
                aspect: [1, 1],
                quality: 0.8,
            });
            if (result.canceled || !current() || changing.current) return;
            const uri = await saveAvatar(account, result.assets[0].uri);
            if (current() && !changing.current) setProfilePhoto(uri);
        } catch {
            Alert.alert(msg('Fotoğraf kaydedilemedi.'));
        }
    };

    const destructive = async (task: () => Promise<void>) => {
        if (!current() || changing.current) return;
        changing.current = true;
        setProcessing(true);
        try {
            await task();
        } catch {
            if (current())
                Alert.alert(
                    msg('İşlem tamamlanamadı'),
                    msg('Bağlantını ve cihazda boş yer olduğunu kontrol edip tekrar dene.'),
                );
        } finally {
            changing.current = false;
            setProcessing(false);
        }
    };

    const handleSignOut = () => {
        Alert.alert(
            msg('Çıkış yap'),
            sync.pending
                ? msg('$0 işlem telefonda bekliyor. Aynı hesapla giriş yaptığında devam edecek.', sync.pending)
                : msg('Bu cihazdan çıkış yapılsın mı?'),
            [
                { text: msg('Vazgeç'), style: 'cancel' },
                {
                    text: msg('Çıkış yap'),
                    style: 'destructive',
                    onPress: () => destructive(signOut),
                },
            ],
        );
    };

    const handleClearData = () => {
        Alert.alert(
            msg('Yerel kopyayı temizle'),
            msg('Bu hesap için cihazdaki sohbetler, tercihler, fotoğraf ve anahtar kopyaları silinir. Sunucu kayıtları yeniden indirilebilir. Bağlı uygulamaların yetkisi devam eder.'),
            [
                { text: msg('Vazgeç'), style: 'cancel' },
                {
                    text: msg('Yerel kopyayı sil'),
                    style: 'destructive',
                    onPress: () =>
                        destructive(async () => {
                            if (!account) return;
                            const blocked = () =>
                                !current() ||
                                db.getFirstSync('SELECT 1 FROM pending LIMIT 1') ||
                                db.getFirstSync('SELECT 1 FROM conflicts LIMIT 1') ||
                                useSync.getState().busy ||
                                useWorkoutStore.getState().activeSession;
                            if (blocked())
                                return Alert.alert(
                                    msg('Önce açık seansı bitir, çakışmaları çöz ve bekleyen kayıtları eşitle.'),
                                );
                            // Commit the guarded SQLite clear synchronously, before another sync can start.
                            clearAllData();
                            useSync.setState({ pending: 0, failed: false, last: '', status: '' });
                            useUserStore.getState().reset();
                            useWorkoutStore.setState((state) => ({
                                historyRevision: state.historyRevision + 1,
                                localReset: state.localReset + 1,
                            }));
                            try {
                                if (Platform.OS !== 'web')
                                    await Notifications.cancelAllScheduledNotificationsAsync();
                                await purgeDeviceData(account);
                                if (current()) Alert.alert(msg('Bu cihazdaki kopya temizlendi.'));
                            } catch {
                                if (current())
                                    Alert.alert(
                                        msg('Cihaz temizliği eksik kaldı'),
                                        msg('Bazı anahtarlar, bildirimler veya fotoğraflar kalmış olabilir. Yeniden temizlemeyi dene.'),
                                    );
                            }
                        }),
                },
            ],
        );
    };

    const handleDeleteAccount = () => {
        Alert.alert(
            msg('Hesabı sil'),
            msg('Hesabın ve sunucu kayıtların kalıcı olarak silinecek. Bu işlem geri alınamaz.'),
            [
                { text: msg('Vazgeç'), style: 'cancel' },
                {
                    text: msg('Hesabı sil'),
                    style: 'destructive',
                    onPress: () => {
                        Alert.alert(
                            msg('Kalıcı olarak silinsin mi?'),
                            msg('Tüm antrenmanlar, planlar ve ilerleme kayıtları silinecek.'),
                            [
                                { text: msg('Vazgeç'), style: 'cancel' },
                                {
                                    text: msg('Evet, hesabı ve kayıtları sil'),
                                    style: 'destructive',
                                    onPress: () =>
                                        destructive(async () => {
                                            if (!account) return;
                                            // Older versions stored keys by server ID only.
                                            try {
                                                const keys = (await listApiKeys()).data;
                                                if (!current()) return;
                                                await reconcileDeviceKeys(account, keys);
                                            } catch {
                                                /* Deletion is still allowed if listing keys fails. */
                                            }
                                            if (!current()) return;
                                            try {
                                                const state = await deleteAccount();
                                                lockAccount(account, state);
                                            } catch {
                                                if (!current()) return;
                                                try {
                                                    const { state } = await deletionStatus();
                                                    if (state !== 'ACTIVE') {
                                                        lockAccount(account, state);
                                                        return;
                                                    }
                                                } catch {
                                                    /* Only clear on a receipt. */
                                                }
                                                if (current())
                                                    Alert.alert(
                                                        msg('Silme doğrulanamadı'),
                                                        msg('Yerel kayıtların korunuyor. Bağlantını kontrol edip yeniden dene.'),
                                                    );
                                            }
                                        }),
                                },
                            ],
                        );
                    },
                },
            ],
        );
    };

    return (
        <View style={styles.root}>
            {/* ── BACKGROUND MESH ───────────────────────────── */}
            <AnimatedBackground />

            {/* ── CONTENT ───────────────────────────────────── */}
            <SafeAreaView edges={['top']} style={{ flex: 1 }}>
                <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
                    {/* ── AVATAR + NAME ─────────────────────── */}
                    <View className="items-center pt-6 pb-8">
                        <Pressable onPress={handlePickPhoto} style={styles.avatar}>
                            {profilePhoto ? (
                                <Image source={{ uri: profilePhoto }} style={styles.avatarImg} />
                            ) : (
                                <Ionicons name="person" size={40} color={Colors.muted} />
                            )}
                            <View style={styles.cameraOverlay}>
                                <Ionicons name="camera" size={12} color="white" />
                            </View>
                        </Pressable>

                        {isEditingName ? (
                            <View className="flex-row items-center gap-2 mt-3">
                                <TextInput
                                    ref={inputRef}
                                    value={draftName}
                                    onChangeText={setDraftName}
                                    onSubmitEditing={handleConfirmName}
                                    returnKeyType="done"
                                    placeholder={msg('Adın')}
                                    placeholderTextColor={Colors.muted}
                                    style={styles.nameInput}
                                    autoFocus
                                />
                                <Pressable
                                    onPress={handleConfirmName}
                                    className="w-8 h-8 rounded-full bg-brand items-center justify-center active:opacity-70"
                                >
                                    <Ionicons name="checkmark" size={16} color="white" />
                                </Pressable>
                            </View>
                        ) : (
                            <Pressable onPress={handleStartEdit} style={styles.nameRow}>
                                <Text style={styles.nameText}>{name || msg('Sporcu')}</Text>
                                <Ionicons
                                    name="pencil"
                                    size={14}
                                    color={Colors.muted}
                                    style={{ marginLeft: 6 }}
                                />
                            </Pressable>
                        )}
                        <Text style={styles.nameSub}>{msg('Düzenlemek için adına dokun')}</Text>
                    </View>

                    <Pressable style={[styles.card, { marginBottom: 16 }]} onPress={syncNow}>
                        <Text style={styles.rowLabel}>
                            {sync.busy ? msg('Eşitleniyor…') : sync.failed ? msg('Tekrar eşitle') : msg('Şimdi eşitle')} ·{' '}
                            {sync.pending} {msg('bekleyen')}
                        </Text>
                        <Text style={styles.rowMuted}>
                            {msg('Son güncelleme')}{' '}
                            {sync.last ? new Date(sync.last).toLocaleString(locale()) : msg('henüz yok')}
                        </Text>
                    </Pressable>
                    <SyncIssues />
                    {/* ── PREFERENCES ───────────────────────── */}
                    <View style={styles.card} className="mb-4">
                        <Text style={styles.sectionLabel} className="mb-3">
                            {msg('Tercihler')}
                        </Text>
                        <LanguagePicker />

                        <View style={styles.divider} className="flex-row items-center justify-between py-3">
                            <View className="flex-row items-center gap-3">
                                <Ionicons name="barbell-outline" size={20} color={Colors.muted} />
                                <Text style={styles.rowLabel}>{msg('Ağırlık birimi')}</Text>
                            </View>
                            <View className="flex-row gap-2">
                                {(['KG', 'LBS'] as const).map((unit) => (
                                    <Pressable
                                        key={unit}
                                        onPress={() => setWeightUnit(unit)}
                                        style={[
                                            styles.pill,
                                            weightUnit === unit ? styles.pillActive : styles.pillInactive,
                                        ]}
                                    >
                                        <Text
                                            style={[
                                                styles.pillText,
                                                weightUnit === unit
                                                    ? styles.pillTextActive
                                                    : styles.pillTextInactive,
                                            ]}
                                        >
                                            {unit}
                                        </Text>
                                    </Pressable>
                                ))}
                            </View>
                        </View>

                        <View className="flex-row items-center justify-between py-3">
                            <View className="flex-row items-center gap-3">
                                <Ionicons name="flame-outline" size={20} color={Colors.muted} />
                                <Text style={styles.rowLabel}>{msg('Hedef RIR')}</Text>
                            </View>
                            <View className="flex-row items-center gap-3">
                                <Pressable
                                    onPress={() => setTargetRIR(Math.max(0, targetRIR - 1))}
                                    style={styles.stepper}
                                >
                                    <Text style={styles.stepperText}>−</Text>
                                </Pressable>
                                <Text style={styles.stepperValue}>{targetRIR}</Text>
                                <Pressable
                                    onPress={() => setTargetRIR(Math.min(5, targetRIR + 1))}
                                    style={styles.stepper}
                                >
                                    <Text style={styles.stepperText}>+</Text>
                                </Pressable>
                            </View>
                        </View>

                        <View style={styles.divider} className="py-3">
                            <View className="flex-row items-center gap-3 mb-2.5">
                                <Ionicons name="timer-outline" size={20} color={Colors.muted} />
                                <Text style={styles.rowLabel}>{msg('Dinlenme')}</Text>
                            </View>
                            <View className="flex-row gap-2">
                                {([60, 90, 120, 180] as const).map((sec) => (
                                    <Pressable
                                        key={sec}
                                        onPress={() => setRestTimerDuration(sec)}
                                        style={[
                                            styles.pill,
                                            { flex: 1, alignItems: 'center' },
                                            restTimerDuration === sec ? styles.pillActive : styles.pillInactive,
                                        ]}
                                    >
                                        <Text
                                            style={[
                                                styles.pillText,
                                                restTimerDuration === sec
                                                    ? styles.pillTextActive
                                                    : styles.pillTextInactive,
                                            ]}
                                        >
                                            {sec < 120 ? `${sec}s` : `${sec / 60}m`}
                                        </Text>
                                    </Pressable>
                                ))}
                            </View>
                        </View>

                        <View className="flex-row items-center justify-between py-3">
                            <View className="flex-row items-center gap-3">
                                <Ionicons name="play-circle-outline" size={20} color={Colors.muted} />
                                <Text style={styles.rowLabel}>{msg('Sayacı otomatik başlat')}</Text>
                            </View>
                            <Switch
                                value={autoStartRestTimer}
                                onValueChange={setAutoStartRestTimer}
                                trackColor={{ false: Colors.muted, true: Colors.brand }}
                                thumbColor="white"
                            />
                        </View>
                    </View>

                    <View style={styles.card} className="mb-4">
                        <ReminderSettings />
                    </View>
                    {/* ── YOUR STATS ────────────────────────── */}
                    <View style={styles.card} className="mb-4">
                        <Text style={styles.sectionLabel} className="mb-3">
                            {msg('İstatistiklerin')}
                        </Text>

                        <Pressable
                            onPress={() => router.push('/records')}
                            style={styles.topDivider}
                            className="flex-row items-center justify-between py-3 active:opacity-70"
                        >
                            <View className="flex-row items-center gap-3">
                                <Ionicons name="trophy-outline" size={20} color="#FFD60A" />
                                <Text style={styles.rowLabel}>{msg('Kişisel rekorlar')}</Text>
                            </View>
                            <Ionicons name="chevron-forward" size={18} color={Colors.muted} />
                        </Pressable>

                        <View style={styles.divider} className="flex-row items-center justify-between py-3">
                            <View className="flex-row items-center gap-3">
                                <Ionicons name="calendar-outline" size={20} color={Colors.muted} />
                                <Text style={styles.rowLabel}>{msg('Toplam antrenman')}</Text>
                            </View>
                            <Text style={styles.rowValue}>{totalWorkouts}</Text>
                        </View>

                        <View className="flex-row items-center justify-between py-3">
                            <View className="flex-row items-center gap-3">
                                <Ionicons name="star-outline" size={20} color={Colors.muted} />
                                <Text style={styles.rowLabel}>{msg('Favori hareketler')}</Text>
                            </View>
                            <Text style={styles.rowMuted}>{favorites}</Text>
                        </View>
                    </View>

                    {/* ── ACHIEVEMENTS ──────────────────────── */}
                    <View style={styles.card} className="mb-4">
                        <Text style={styles.sectionLabel} className="mb-1">
                            {msg('Başarılar')}
                        </Text>
                        {streak && (
                            <Text style={[styles.rowMuted, { fontSize: 12, marginBottom: 12 }]}>
                                {msg('Güncel')} {countLabel(streak.currentStreak, 'hafta')} · {msg('En iyi')} {countLabel(streak.longestStreak, 'hafta')}
                            </Text>
                        )}
                        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
                            {STREAK_MILESTONES.map((m) => {
                                const earned = (streak?.earnedMilestones ?? []).some(
                                    (e) => e.weeks === m.weeks,
                                );
                                return (
                                    <View
                                        key={m.weeks}
                                        style={[
                                            styles.badge,
                                            earned
                                                ? {
                                                      borderColor: `${m.color}60`,
                                                      backgroundColor: `${m.color}12`,
                                                  }
                                                : styles.badgeLocked,
                                        ]}
                                    >
                                        <Text style={{ fontSize: 22, opacity: earned ? 1 : 0.25 }}>
                                            {m.emoji}
                                        </Text>
                                        <Text
                                            style={[
                                                styles.badgeLabel,
                                                { color: earned ? m.color : Colors.muted },
                                            ]}
                                        >
                                            {m.label}
                                        </Text>
                                        <Text style={[styles.badgeWeeks, { color: Colors.muted }]}>
                                            {m.weeks} {msg('hf')}
                                        </Text>
                                    </View>
                                );
                            })}
                        </View>
                    </View>

                    {/* ── BODY WEIGHT ───────────────────────── */}
                    <View style={styles.card} className="mb-4">
                        <Text style={styles.sectionLabel} className="mb-3">
                            {msg('Vücut ağırlığı')}
                        </Text>

                        <View style={styles.divider} className="flex-row items-center justify-between py-3">
                            <View className="flex-row items-center gap-3">
                                <Ionicons name="scale-outline" size={20} color={Colors.muted} />
                                <TextInput
                                    value={draftWeight}
                                    onChangeText={(v) => {
                                        dirtyWeight.current = true;
                                        setDraftWeight(v);
                                    }}
                                    onSubmitEditing={handleLogWeight}
                                    placeholder={weightUnit === 'KG' ? 'kg' : 'lb'}
                                    placeholderTextColor={Colors.muted}
                                    keyboardType="decimal-pad"
                                    returnKeyType="done"
                                    style={{ color: Colors.ink, fontSize: 16, minWidth: 60 }}
                                />
                            </View>
                            <Pressable
                                onPress={handleLogWeight}
                                style={[styles.pill, styles.pillActive]}
                                className="active:opacity-70"
                            >
                                <Text style={[styles.pillText, styles.pillTextActive]}>{msg('Kaydet')}</Text>
                            </Pressable>
                        </View>

                        {weightHistory.length >= 2 ? (
                            <View className="mt-3">
                                <WeightLineChart data={[...weightHistory].reverse()} />
                            </View>
                        ) : weightHistory.length === 1 ? (
                            <Text style={styles.rowMuted} className="py-3 text-center text-xs">
                                {msg('Grafik için iki farklı günün kaydı gerekir.')}
                            </Text>
                        ) : null}

                        {weightHistory.length > 0 && (
                            <View className="flex-row items-center justify-between pt-3">
                                <Text style={styles.rowMuted}>{msg('Son kayıt')}</Text>
                                <Text style={styles.rowValue}>
                                    {displayLoad(weightHistory[0].weightKg, weightUnit, 2)}{' '}
                                    {weightUnit === 'KG' ? 'kg' : 'lb'}
                                </Text>
                            </View>
                        )}
                    </View>

                    {/* ── MY TEMPLATES ──────────────────────── */}
                    <View style={styles.card} className="mb-4">
                        <View className="flex-row items-center justify-between mb-3">
                            <Text style={styles.sectionLabel}>{msg('Planlarım')}</Text>
                            <Pressable
                                onPress={() => router.push('/template/create')}
                                className="flex-row items-center gap-1 active:opacity-70"
                            >
                                <Ionicons name="add" size={16} color={Colors.brand} />
                                <Text className="text-brand text-sm font-outfit-semibold">{msg('Yeni')}</Text>
                            </Pressable>
                        </View>

                        {templates.length === 0 ? (
                            <Text style={styles.emptyText} className="py-2 text-center">
                                {msg('Henüz plan yok. İlk planını oluştur.')}
                            </Text>
                        ) : (
                            templates.map((template) => (
                                <View
                                    key={template.id}
                                    style={styles.divider}
                                    className="flex-row items-center justify-between py-3"
                                >
                                    <Pressable
                                        onPress={() => router.push(('/template/' + template.id) as never)}
                                        className="flex-1 active:opacity-70"
                                    >
                                        <Text style={styles.rowLabel} className="font-outfit-semibold">
                                            {template.name}
                                        </Text>
                                        <Text style={styles.rowMuted} className="mt-0.5 text-xs">
                                            {countLabel(template.exercises.length, 'hareket')}
                                        </Text>
                                    </Pressable>
                                    <Pressable
                                        onPress={() => handleDeleteTemplate(template)}
                                        className="w-8 h-8 items-center justify-center active:opacity-70"
                                    >
                                        <Ionicons name="trash-outline" size={18} color={Colors.negative} />
                                    </Pressable>
                                </View>
                            ))
                        )}
                    </View>

                    {/* ── APP INFO ─────────────────────────── */}
                    <View style={styles.card} className="mb-4">
                        <Text style={styles.sectionLabel} className="mb-3">
                            {msg('Uygulama')}
                        </Text>

                        <Pressable
                            onPress={() => router.push('/connected-apps' as never)}
                            style={styles.divider}
                            className="flex-row items-center justify-between py-3 active:opacity-70"
                        >
                            <View className="flex-row items-center gap-3">
                                <Ionicons name="link-outline" size={20} color={Colors.muted} />
                                <Text style={styles.rowLabel}>{msg('Bağlı uygulamalar')}</Text>
                            </View>
                            <Ionicons name="chevron-forward" size={18} color={Colors.muted} />
                        </Pressable>

                        <View style={styles.divider} className="flex-row items-center justify-between py-3">
                            <View className="flex-row items-center gap-3">
                                <Ionicons name="information-circle-outline" size={20} color={Colors.muted} />
                                <Text style={styles.rowLabel}>{msg('Sürüm')}</Text>
                            </View>
                            <Text style={styles.rowMuted}>{Constants.expoConfig?.version ?? '—'}</Text>
                        </View>

                        <View className="flex-row items-center justify-between py-3">
                            <View className="flex-row items-center gap-3">
                                <Ionicons name="heart-outline" size={20} color={Colors.muted} />
                                <Text style={styles.rowLabel}>{msg('Alpgiray tarafından geliştirildi')}</Text>
                            </View>
                        </View>
                    </View>

                    {/* ── DANGER ZONE ───────────────────────── */}
                    <View style={styles.card}>
                        <Text style={styles.sectionLabel} className="mb-3">
                            {processing ? msg('İşlem sürüyor…') : msg('Hesap ve veriler')}
                        </Text>
                        <Pressable
                            disabled={processing}
                            onPress={handleSignOut}
                            style={styles.divider}
                            className="flex-row items-center justify-between py-3 active:opacity-70"
                        >
                            <View className="flex-row items-center gap-3">
                                <Ionicons name="log-out-outline" size={20} color={Colors.negative} />
                                <Text style={styles.dangerText}>{msg('Çıkış yap')}</Text>
                            </View>
                            <Ionicons name="chevron-forward" size={18} color={Colors.negative} />
                        </Pressable>
                        <Pressable
                            disabled={processing}
                            onPress={handleClearData}
                            style={styles.divider}
                            className="flex-row items-center justify-between py-3 active:opacity-70"
                        >
                            <View className="flex-row items-center gap-3">
                                <Ionicons name="trash-outline" size={20} color={Colors.negative} />
                                <Text style={styles.dangerText}>{msg('Yerel kopyayı temizle')}</Text>
                            </View>
                            <Ionicons name="chevron-forward" size={18} color={Colors.negative} />
                        </Pressable>
                        <Pressable
                            disabled={processing}
                            onPress={handleDeleteAccount}
                            className="flex-row items-center justify-between py-3 active:opacity-70"
                        >
                            <View className="flex-row items-center gap-3">
                                <Ionicons name="person-remove-outline" size={20} color={Colors.negative} />
                                <View>
                                    <Text style={styles.dangerText}>{msg('Hesabı sil')}</Text>
                                    <Text
                                        style={{
                                            color: 'rgba(255,59,48,0.5)',
                                            fontSize: 11,
                                            fontFamily: 'Outfit_400Regular',
                                        }}
                                    >
                                        {msg('Hesabın ve tüm kayıtların kalıcı olarak silinir.')}
                                    </Text>
                                </View>
                            </View>
                            <Ionicons name="chevron-forward" size={18} color={Colors.negative} />
                        </Pressable>
                    </View>
                </ScrollView>
            </SafeAreaView>
        </View>
    );
}

const styles = StyleSheet.create({
    root: {
        flex: 1,
        backgroundColor: Colors.canvas,
    },
    scrollContent: {
        paddingHorizontal: 16,
        paddingBottom: 110,
    },
    /* avatar */
    avatar: {
        width: 88,
        height: 88,
        borderRadius: 44,
        backgroundColor: Colors.soft,
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
        borderWidth: 2,
        borderColor: Colors.line,
    },
    avatarImg: {
        width: 88,
        height: 88,
        borderRadius: 44,
    },
    cameraOverlay: {
        position: 'absolute',
        bottom: 0,
        left: 0,
        right: 0,
        height: 26,
        backgroundColor: 'rgba(0,0,0,0.5)',
        alignItems: 'center',
        justifyContent: 'center',
    },
    nameInput: {
        color: Colors.ink,
        fontSize: 20,
        fontWeight: 'bold',
        borderBottomWidth: 1,
        borderBottomColor: Colors.brand,
        paddingBottom: 4,
        minWidth: 120,
        textAlign: 'center',
    },
    nameRow: {
        flexDirection: 'row',
        alignItems: 'center',
        marginTop: 14,
    },
    nameText: {
        color: Colors.ink,
        fontSize: 24,
        fontWeight: 'bold',
    },
    nameSub: {
        color: Colors.muted,
        fontSize: 12,
        marginTop: 4,
    },
    /* cards */
    card: {
        backgroundColor: Colors.surface,
        borderWidth: 1,
        borderColor: Colors.line,
        borderRadius: 16,
        paddingHorizontal: 16,
        paddingVertical: 12,
    },
    sectionLabel: {
        color: Colors.muted,
        fontSize: 11,
        fontWeight: '600',
        textTransform: 'uppercase',
        letterSpacing: 1,
    },
    divider: {
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: Colors.line,
    },
    topDivider: {
        borderTopWidth: StyleSheet.hairlineWidth,
        borderTopColor: Colors.line,
    },
    rowLabel: {
        color: Colors.ink,
        fontSize: 16,
    },
    rowValue: {
        color: Colors.ink,
        fontWeight: 'bold',
        fontSize: 16,
    },
    rowMuted: {
        color: Colors.muted,
        fontSize: 14,
    },
    emptyText: {
        color: Colors.muted,
        fontSize: 14,
    },
    dangerText: {
        color: Colors.negative,
        fontSize: 16,
        fontWeight: '600',
    },
    /* preference controls */
    pill: {
        paddingHorizontal: 16,
        paddingVertical: 6,
        borderRadius: 999,
    },
    pillActive: {
        backgroundColor: Colors.brand,
    },
    pillInactive: {
        backgroundColor: Colors.soft,
    },
    pillText: {
        fontSize: 14,
        fontWeight: '600',
    },
    pillTextActive: {
        color: 'white',
    },
    pillTextInactive: {
        color: Colors.muted,
    },
    stepper: {
        width: 32,
        height: 32,
        borderRadius: 16,
        backgroundColor: Colors.soft,
        alignItems: 'center',
        justifyContent: 'center',
    },
    stepperText: {
        color: Colors.ink,
        fontSize: 18,
        fontWeight: 'bold',
    },
    stepperValue: {
        color: Colors.ink,
        fontSize: 18,
        fontWeight: 'bold',
        width: 24,
        textAlign: 'center',
    },
    badge: {
        flex: 1,
        minWidth: '28%',
        alignItems: 'center',
        borderWidth: 1,
        borderRadius: 14,
        paddingVertical: 10,
        paddingHorizontal: 6,
        gap: 3,
    },
    badgeLocked: {
        borderColor: Colors.line,
        backgroundColor: Colors.surface,
    },
    badgeLabel: {
        fontSize: 10,
        fontWeight: '600',
        textAlign: 'center',
    },
    badgeWeeks: {
        fontSize: 10,
    },
});
