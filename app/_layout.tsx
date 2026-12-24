import { msg } from '../src/i18n/language';
import { loadLanguage } from '../src/i18n/useLanguage';
import { Colors } from '../src/constants/theme';
import * as Notifications from 'expo-notifications';
import * as SplashScreen from 'expo-splash-screen';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { Text, View, Pressable, Alert, AppState, Platform } from 'react-native';
import AppSplashScreen from '../src/components/layout/AppSplashScreen';

SplashScreen.preventAutoHideAsync();

Notifications.setNotificationHandler({
    handleNotification: async () => ({
        shouldShowAlert: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
        shouldShowBanner: true,
        shouldShowList: true,
    }),
});
import '../global.css';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { restoreReminders } from '../src/services/notifications/workoutReminder';
import { cleanupMarker, readClosure, resumeClosures } from '../src/services/storage/accountCleanup';
import { purgeDeviceData } from '../src/services/storage/deviceVault';
import db, { clearAllData, selectDatabase, releaseDatabase } from '../src/services/storage/database';
import { readDraft, saveDraft } from '../src/services/storage/workoutStorage';
import { useWorkoutStore } from '../src/store/workoutStore';
import { seedExercises } from '../src/services/storage/exerciseStorage';
import { startSync, syncNow } from '../src/services/sync';
import { cancelRequests } from '../src/services/api/client';
import OnboardingModal from '../src/components/layout/OnboardingModal';
import { useUserStore, restoreProfile } from '../src/store/userStore';
import { useAuthStore } from '../src/store/authStore';
import {
    useFonts,
    Outfit_300Light,
    Outfit_400Regular,
    Outfit_500Medium,
    Outfit_600SemiBold,
    Outfit_700Bold,
} from '@expo-google-fonts/outfit';

// Apply Outfit as the default font for all Text components
(Text as any).defaultProps = (Text as any).defaultProps ?? {};
(Text as any).defaultProps.style = [{ fontFamily: 'Outfit_400Regular' }];

export default function RootLayout() {
    const [loaded, setLoaded] = useState(false);
    useEffect(() => {
        loadLanguage().then(() => setLoaded(true));
    }, []);
    return loaded ? <AppRoot /> : null;
}

function AppRoot() {
    const { session, isInitialized, initialize, signOut, closure, lockAccount } = useAuthStore();
    const localReset = useWorkoutStore((s) => s.localReset);
    const userId = session?.user.id;
    const [ready, setReady] = useState<string>();
    const [error, setError] = useState(false);
    const [profileError, setProfileError] = useState(false);
    const [skipFont, setSkipFont] = useState(false);
    const [retry, setRetry] = useState(0);
    const { name, setName } = useUserStore();
    const [fontsLoaded, fontError] = useFonts({
        Outfit_300Light,
        Outfit_400Regular,
        Outfit_500Medium,
        Outfit_600SemiBold,
        Outfit_700Bold,
    });

    useEffect(() => {
        let mounted = true;
        if (!isInitialized)
            initialize().catch(() => {
                if (mounted) setError(true);
            });
        return () => {
            mounted = false;
        };
    }, [retry, isInitialized, initialize]);

    useEffect(() => {
        const timer = setTimeout(() => setSkipFont(true), 6000);
        return () => clearTimeout(timer);
    }, []);
    useEffect(() => {
        if (!isInitialized) return;
        setProfileError(false);
        setError(false);
        let cancelled = false;
        const stop: (() => void)[] = [];
        async function prepare() {
            if (userId && closure) await AsyncStorage.setItem(cleanupMarker(userId), closure);
            const incomplete = await resumeClosures(userId, () => cancelled);
            if (cancelled) return;
            if (incomplete)
                Alert.alert(
                    msg('Cihaz temizliği yarım kaldı'),
                    msg('Uygulamayı yeniden açtığında temizlik tekrar denenecek.'),
                );
            if (!userId) {
                setReady('guest');
                return;
            }
            const legacy = (await AsyncStorage.getItem('apex-original-owner')) === userId;
            const marker = cleanupMarker(userId);
            const pending = await readClosure(userId);
            if (cancelled) return;
            if (!closure && (pending === 'DELETED' || pending === 'PENDING')) {
                lockAccount(userId, pending);
                return;
            }
            if (closure) {
                // Only a server receipt or a locked account can enter this branch.
                selectDatabase(userId, legacy);
                clearAllData();
                await purgeDeviceData(userId);
                if (cancelled) return;
                if (Platform.OS !== 'web') await Notifications.cancelAllScheduledNotificationsAsync();
                if (cancelled) return;
                await signOut();
                await AsyncStorage.removeItem(marker);
                Alert.alert(
                    closure === 'PENDING' ? msg('Silme isteğin alındı') : msg('Hesabın silindi'),
                    closure === 'PENDING'
                        ? msg('Bu cihaz temizlendi. Sunucu kalan silme adımlarını otomatik olarak yeniden deneyecek.')
                        : msg('Bu cihazdaki hesap kayıtların da temizlendi.'),
                );
                return;
            }
            selectDatabase(userId, legacy);
            if (Platform.OS !== 'web') restoreReminders().catch(() => {});
            await seedExercises();
            if (cancelled) return;
            const profile = db.getFirstSync<{ value: string }>(
                "SELECT value FROM app_meta WHERE key='profile'",
            );
            if (profile) restoreProfile(profile.value);
            const activeSession = readDraft();
            useWorkoutStore.setState({ activeSession, isWorkoutActive: !!activeSession });
            stop.push(
                useUserStore.subscribe((state) => {
                    try {
                        db.runSync(
                            "INSERT OR REPLACE INTO app_meta VALUES('profile',?)",
                            JSON.stringify(state),
                        );
                        setProfileError(false);
                    } catch {
                        setProfileError(true);
                    }
                }),
            );
            stop.push(
                useWorkoutStore.subscribe((state, prior) => {
                    if (state.activeSession === prior.activeSession) return;
                    try {
                        saveDraft(state.activeSession);
                        if (state.draftError) useWorkoutStore.setState({ draftError: false });
                    } catch {
                        useWorkoutStore.setState({ draftError: true });
                    }
                }),
            );
            stop.push(startSync());
            const sub = AppState.addEventListener('change', (state) => {
                if (state === 'active') void syncNow();
            });
            stop.push(() => sub.remove());
            setReady(userId);
        }
        const deadline = setTimeout(() => {
            if (!cancelled) {
                cancelled = true;
                setError(true);
            }
        }, 30000);
        prepare()
            .catch(() => {
                if (!cancelled) setError(true);
            })
            .finally(() => clearTimeout(deadline));
        return () => {
            clearTimeout(deadline);
            cancelled = true;
            stop.forEach((unsubscribe) => unsubscribe());
            cancelRequests();
            try {
                if (userId && db) db.runSync("DELETE FROM app_meta WHERE key='reminder'");
            } catch {
                /* Continue releasing a damaged database. */
            }
            if (userId && Platform.OS !== 'web')
                Notifications.cancelAllScheduledNotificationsAsync().catch(() => {});
            useUserStore.getState().reset();
            useWorkoutStore.setState({
                activeSession: null,
                isWorkoutActive: false,
                historyRevision: 0,
                draftError: false,
            });
            releaseDatabase();
            setReady(undefined);
        };
    }, [isInitialized, userId, retry, closure, lockAccount, signOut]);

    const isReady =
        !closure && !!(fontsLoaded || fontError || skipFont) && isInitialized && ready === (userId ?? 'guest');
    useEffect(() => {
        if (isReady || error) SplashScreen.hideAsync();
    }, [isReady, error]);
    if (error)
        return (
            <View className="flex-1 bg-canvas items-center justify-center px-6">
                <Text className="text-ink text-center mb-4">
                    {closure
                        ? msg('Silme isteğin alındı. Bu cihazın temizliği tamamlanamadı.')
                        : msg('Uygulama başlatılamadı. Kayıtların korunuyor.')}
                </Text>
                <Pressable
                    onPress={() => {
                        setError(false);
                        setRetry((n) => n + 1);
                    }}
                    className="bg-brand rounded-full px-6 py-4"
                >
                    <Text className="text-white">{msg('Tekrar dene')}</Text>
                </Pressable>
                {!!userId && !closure && (
                    <Pressable
                        onPress={() => signOut().catch(() => Alert.alert(msg('Çıkış yapılamadı.')))}
                        className="p-4"
                    >
                        <Text className="text-ink">{msg('Oturumu kapat')}</Text>
                    </Pressable>
                )}
            </View>
        );
    if (!isReady) return <AppSplashScreen />;
    return (
        <View style={{ flex: 1, backgroundColor: Colors.canvas }}>
            <StatusBar style="dark" />
            {profileError && (
                <Pressable
                    className="bg-brand pt-12 pb-3 px-4"
                    onPress={() => useUserStore.setState({ ...useUserStore.getState() })}
                >
                    <Text className="text-white">
                        {msg('Tercihler kaydedilemedi. Cihazda yer açıp tekrar denemek için dokun.')}
                    </Text>
                </Pressable>
            )}
            <Stack
                key={ready + '-' + localReset}
                screenOptions={{ headerShown: false, contentStyle: { backgroundColor: Colors.canvas } }}
            >
                <Stack.Protected guard={!userId}>
                    <Stack.Screen name="(auth)" />
                </Stack.Protected>
                <Stack.Protected guard={!!userId}>
                    <Stack.Screen name="(tabs)" />
                    {[
                        'connected-apps',
                        'exercise-detail',
                        'exercises',
                        'records',
                        'template',
                        'featured-plan',
                        'workout/[sessionId]',
                        'analyse',
                    ].map((route) => (
                        <Stack.Screen key={route} name={route} />
                    ))}
                </Stack.Protected>
            </Stack>
            <OnboardingModal isVisible={!!userId && !name} onComplete={setName} />
        </View>
    );
}
