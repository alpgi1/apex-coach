import { countLabel, msg, locale } from '../../src/i18n/language';
import { useLanguage } from '../../src/i18n/useLanguage';
import { activitySummary, measurementSummary } from '../../src/utils/setEntry';
import { syncNow, useSync } from '../../src/services/sync';
import { useWorkoutStore } from '../../src/store/workoutStore';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Alert, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { weekOf, WeekPicker, WeekSummary } from '../../src/components/dashboard/TrainingWeek';
import StartWorkoutModal from '../../src/components/workout/StartWorkoutModal';
import { Photos } from '../../src/constants/photos';
import { Colors as C } from '../../src/constants/theme';
import { useWorkoutSession } from '../../src/hooks/useWorkoutSession';
import { computeInsights, Insight } from '../../src/services/analytics/computeInsights';
import { getAllExercises } from '../../src/services/storage/exerciseStorage';
import { calculateStreak } from '../../src/services/storage/streakStorage';
import { getAllTemplates, getTemplateById } from '../../src/services/storage/templateStorage';
import { getWorkoutWindow, deleteWorkoutSession } from '../../src/services/storage/workoutStorage';
import { useUserStore } from '../../src/store/userStore';
import { WorkoutSession, WorkoutTemplate } from '../../src/types/workout.types';
import { formatVolume, isSameDay, isToday } from '../../src/utils/formatters';

export default function DashboardScreen() {
    const language = useLanguage();
    const unit = useUserStore((s) => s.weightUnit);
    const router = useRouter();
    const sync = useSync();
    const { name, profilePhoto, targetRIR } = useUserStore();
    const { isWorkoutActive, activeSession, startWorkout } = useWorkoutSession();
    const [visible, setVisible] = useState(false);
    const [history, setHistory] = useState<WorkoutSession[]>([]);
    const [insights, setInsights] = useState<Insight[]>([]);
    const [dismissed, setDismissed] = useState<string[]>([]);
    const [streak, setStreak] = useState(0);
    const [plans, setPlans] = useState<WorkoutTemplate[]>([]);
    const [date, setDate] = useState(() => new Date());
    const [error, setError] = useState(false);
    const historyRevision = useWorkoutStore((state) => state.historyRevision);
    const [revision, setRevision] = useState(0);

    useFocusEffect(
        useCallback(() => {
            let current = true;
            Promise.all([getWorkoutWindow(date), getAllExercises(), calculateStreak(), getAllTemplates()])
                .then(([sessions, exercises, status, templates]) => {
                    if (!current) return;
                    setHistory(sessions);
                    setPlans(templates);
                    setStreak(status.currentStreak);
                    setInsights(
                        computeInsights(
                            sessions,
                            new Map(exercises.map((e) => [e.id, e])),
                            10 - targetRIR,
                            unit,
                        ),
                    );
                    setError(false);
                })
                .catch(() => {
                    if (current) setError(true);
                });
            return () => {
                current = false;
            };
        }, [targetRIR, revision, historyRevision, date, unit]),
    );

    const week = useMemo(() => weekOf(date, history), [date, history, language]);
    const today = isToday(date);
    const selected = history.filter((s) => isSameDay(date, new Date(s.startTime)));
    const rows = today ? history.slice(0, 3) : selected;
    const active = isWorkoutActive ? activeSession : null;
    const firstName = name.trim().split(/\s+/)[0];
    const openStats = () => router.push('/(tabs)/analyse');
    const start = async (label: string, template?: WorkoutTemplate) => {
        if (template) {
            const current = await getTemplateById(template.id).catch(() => null);
            if (current?.updatedAt !== template.updatedAt) {
                Alert.alert(msg('Plan değişti'), msg('Son sürümü görmek için planı yeniden aç.'));
                setRevision((v) => v + 1);
                return;
            }
        }
        if (!useWorkoutStore.getState().isWorkoutActive) {
            if (!startWorkout(label, template)) return;
        }
        router.navigate('/(tabs)/workout');
    };
    const remove = (id: string) =>
        Alert.alert(msg('Antrenmanı sil'), msg('Bu antrenman geçmişinden silinsin mi?'), [
            { text: msg('Vazgeç'), style: 'cancel' },
            {
                text: msg('Sil'),
                style: 'destructive',
                onPress: async () => {
                    try {
                        await deleteWorkoutSession(id);
                        setHistory((items) => items.filter((s) => s.id !== id));
                        setRevision((v) => v + 1);
                    } catch {
                        Alert.alert(msg('Kayıt silinemedi'));
                    }
                },
            },
        ]);

    const hero = active
        ? {
              label: msg('DEVAM EDİYOR'),
              title: active.name,
              sub: countLabel(active.logs.length, 'hareket'),
              action: msg('Devam et'),
              press: () => router.navigate('/(tabs)/workout'),
          }
        : today
          ? {
                label: msg('BUGÜN'),
                title: msg('Antrenman'),
                sub: plans.length ? countLabel(plans.length, 'kayıtlı plan') : msg('Hareketlerini kendin seç.'),
                action: msg('Başla'),
                press: () => setVisible(true),
            }
          : {
                label: date
                    .toLocaleDateString(locale(), { day: 'numeric', month: 'long' })
                    .toLocaleUpperCase(locale()),
                title: selected.length ? selected[0].name : date < new Date() ? msg('Kayıt yok') : msg('Planlarım'),
                sub: selected.length
                    ? countLabel(selected.length, 'antrenman')
                    : date < new Date()
                      ? msg('Bu gün için kayıt bulunamadı.')
                      : msg('Kayıtlı planlarını incele.'),
                action: selected.length ? msg('İncele') : date < new Date() ? msg('Bugüne dön') : msg('Planlara git'),
                press: () =>
                    selected.length
                        ? router.push(`/workout/${selected[0].id}`)
                        : date < new Date()
                          ? setDate(new Date())
                          : router.navigate('/(tabs)/workout'),
            };

    return (
        <SafeAreaView edges={['top']} style={styles.root}>
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.page}>
                <View style={styles.row}>
                    <Text style={styles.hello} numberOfLines={1} adjustsFontSizeToFit>
                        {firstName ? msg('Merhaba,') + ' ' + firstName : msg('Merhaba')}
                    </Text>
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={msg('Profil')}
                        style={styles.avatar}
                        onPress={() => router.navigate('/(tabs)/profile')}
                    >
                        {profilePhoto ? (
                            <Image source={{ uri: profilePhoto }} style={StyleSheet.absoluteFill} />
                        ) : (
                            <Text style={styles.initial}>
                                {firstName.charAt(0).toLocaleUpperCase(locale()) || 'A'}
                            </Text>
                        )}
                    </Pressable>
                </View>
                <WeekPicker date={date} week={week} onChange={setDate} />
                {error && (
                    <Pressable style={styles.card} onPress={() => setRevision((v) => v + 1)}>
                        <Text style={styles.link}>{msg('Geçmiş yüklenemedi. Tekrar dene.')}</Text>
                    </Pressable>
                )}
                {(sync.pending > 0 || sync.failed) && (
                    <Pressable onPress={syncNow} style={[styles.card, { marginTop: 0, marginBottom: 12 }]}>
                        <Text style={styles.link}>
                            {sync.busy ? msg('Eşitleniyor…') : sync.failed ? msg('Eşitlemeyi tekrar dene') : msg('Eşitle')} ·{' '}
                            {countLabel(sync.pending, 'bekleyen işlem')}
                        </Text>
                        <Text style={styles.detail}>
                            {msg('Son güncelleme')}{' '}
                            {sync.last ? new Date(sync.last).toLocaleString(locale()) : msg('henüz yok')}
                        </Text>
                    </Pressable>
                )}
                <View style={styles.hero}>
                    <Image source={Photos.row} style={styles.photo} resizeMode="cover" accessible={false} />
                    <LinearGradient
                        colors={['#EEF0FF', '#E9EDFF', '#DFE6FF8A', '#4053DF0A']}
                        locations={[0, 0.401, 0.57, 0.86]}
                        start={{ x: 0, y: 0.48 }}
                        end={{ x: 1, y: 0.52 }}
                        style={StyleSheet.absoluteFill}
                    />
                    <View style={styles.heroText}>
                        <Text style={styles.eyebrow}>{hero.label}</Text>
                        <Text numberOfLines={2} adjustsFontSizeToFit style={styles.heroTitle}>
                            {hero.title}
                        </Text>
                        <Text style={styles.subtitle}>{hero.sub}</Text>
                    </View>
                    <Pressable accessibilityRole="button" onPress={hero.press} style={styles.start}>
                        <Ionicons
                            name={today || active ? 'play' : 'arrow-forward'}
                            size={15}
                            color={C.surface}
                        />
                        <Text style={styles.startText}>{hero.action}</Text>
                    </Pressable>
                </View>
                <View style={styles.heading}>
                    <Text style={styles.title}>
                        {week.some((d) => isToday(d.day)) ? msg('Bu hafta') : msg('Seçilen hafta')}
                    </Text>
                    <Pressable
                        onPress={openStats}
                        accessibilityRole="button"
                        style={{ minHeight: 48, justifyContent: 'center' }}
                    >
                        <Text style={styles.link}>{msg('Gelişim ›')}</Text>
                    </Pressable>
                </View>
                <WeekSummary week={week} onPress={openStats} />
                <Pressable style={[styles.card, styles.row]} onPress={() => router.navigate('/(tabs)/coach')}>
                    <View style={styles.icon}>
                        <Ionicons name="sparkles" size={22} color={C.brand} />
                    </View>
                    <View style={styles.flex}>
                        <Text style={styles.name}>{msg('Apex Koç')}</Text>
                        <Text style={styles.detail}>{msg('Antrenmanını birlikte değerlendir.')}</Text>
                    </View>
                    <Ionicons name="chevron-forward" size={18} color={C.muted} />
                </Pressable>
                {!!streak && <Text style={styles.streak}>{msg('Antrenman serin ·')} {countLabel(streak, 'hafta')}</Text>}
                {insights
                    .filter((i) => !dismissed.includes(i.id))
                    .map((i) => (
                        <View style={[styles.row, styles.card]} key={i.id}>
                            <View style={styles.flex}>
                                <Text style={styles.name}>{i.title}</Text>
                                <Text style={styles.detail}>{i.message}</Text>
                            </View>
                            <Pressable
                                accessibilityLabel={msg('Öneriyi gizle')}
                                accessibilityRole="button"
                                style={styles.iconButton}
                                onPress={() => setDismissed((ids) => [...ids, i.id])}
                            >
                                <Ionicons name="close" size={19} color={C.muted} />
                            </Pressable>
                        </View>
                    ))}
                <View style={styles.heading}>
                    <Text style={styles.title}>{today ? msg('Son antrenmanlar') : msg('Günün kayıtları')}</Text>
                    {today && (
                        <Pressable
                            onPress={openStats}
                            accessibilityRole="button"
                            style={{ minHeight: 48, justifyContent: 'center' }}
                        >
                            <Text style={styles.link}>{msg('Tümü ›')}</Text>
                        </Pressable>
                    )}
                </View>
                {rows.length === 0 && <Text style={styles.detail}>{msg('Bu dönem için antrenman kaydı yok.')}</Text>}
                {rows.map((s) => (
                    <View style={[styles.card, styles.row]} key={s.id}>
                        <Pressable style={styles.flex} onPress={() => router.push(`/workout/${s.id}`)}>
                            <Text style={styles.name} numberOfLines={1}>
                                {s.name}
                            </Text>
                            <Text style={styles.detail}>
                                {new Date(s.startTime).toLocaleDateString(locale())} ·{' '}
                                {countLabel(s.logs.reduce((n, l) => n + l.sets.filter((x) => x.isCompleted).length, 0), 'set')} · {activitySummary(s, unit)}
                            </Text>
                        </Pressable>
                        <Pressable
                            accessibilityLabel={msg('$0 kaydını sil', s.name)}
                            onPress={() => remove(s.id)}
                            accessibilityRole="button"
                            style={styles.iconButton}
                        >
                            <Ionicons name="trash-outline" size={19} color={C.negative} />
                        </Pressable>
                    </View>
                ))}
            </ScrollView>
            <StartWorkoutModal isVisible={visible} onClose={() => setVisible(false)} onStart={start} />
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    root: { flex: 1, backgroundColor: C.canvas },
    page: {
        paddingHorizontal: 20,
        paddingTop: 18,
        paddingBottom: 32,
        maxWidth: 660,
        width: '100%',
        alignSelf: 'center',
    },
    flex: { flex: 1 },
    row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    hello: { flex: 1, fontFamily: 'Outfit_700Bold', fontSize: 30, letterSpacing: -1.1, color: C.ink },
    iconButton: { width: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
    avatar: {
        width: 48,
        height: 48,
        borderRadius: 24,
        backgroundColor: '#E0E5FF',
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
    },
    initial: { fontSize: 19, fontFamily: 'Outfit_700Bold', color: C.brand },
    hero: {
        backgroundColor: C.tint,
        borderRadius: 26,
        overflow: 'hidden',
        padding: 22,
        minHeight: 208,
        justifyContent: 'space-between',
        gap: 20,
    },
    photo: { width: '63%', height: '100%', position: 'absolute', top: 0, right: 0 },
    heroText: { width: '59%' },
    eyebrow: { color: '#3547BC', fontFamily: 'Outfit_700Bold', fontSize: 11, letterSpacing: 1.2 },
    heroTitle: {
        color: '#131B46',
        fontSize: 30,
        letterSpacing: -1,
        fontFamily: 'Outfit_700Bold',
        marginTop: 7,
    },
    subtitle: { fontFamily: 'Outfit_500Medium', color: '#404B70', fontSize: 13, marginTop: 4 },
    start: {
        borderRadius: 28,
        minHeight: 48,
        backgroundColor: C.brand,
        paddingHorizontal: 23,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 9,
        alignSelf: 'flex-start',
    },
    startText: { color: C.surface, fontFamily: 'Outfit_600SemiBold', fontSize: 16 },
    heading: {
        marginTop: 21,
        marginBottom: 12,
        alignItems: 'center',
        justifyContent: 'space-between',
        flexDirection: 'row',
    },
    title: { fontFamily: 'Outfit_700Bold', fontSize: 21, letterSpacing: -0.6, color: C.ink },
    link: { fontSize: 14, fontFamily: 'Outfit_600SemiBold', color: C.brand },
    name: { fontFamily: 'Outfit_600SemiBold', fontSize: 16, color: C.ink },
    detail: { color: C.muted, fontSize: 13, marginTop: 3, lineHeight: 18 },
    card: {
        borderRadius: 21,
        padding: 15,
        marginTop: 12,
        backgroundColor: C.surface,
        borderColor: C.line,
        borderWidth: 1,
    },
    icon: {
        backgroundColor: C.tint,
        width: 44,
        height: 44,
        borderRadius: 15,
        alignItems: 'center',
        justifyContent: 'center',
    },
    streak: { color: C.muted, fontSize: 13, marginTop: 14 },
});
