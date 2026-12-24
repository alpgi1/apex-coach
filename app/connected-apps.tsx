import { msg, locale } from '../src/i18n/language';
import { Colors } from '../src/constants/theme';
import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { useFocusEffect, useRouter } from 'expo-router';
import { useAuthStore } from '../src/store/authStore';
import {
    saveDeviceKey,
    readDeviceKey,
    removeDeviceKey,
    reconcileDeviceKeys,
} from '../src/services/storage/deviceVault';
import { useCallback, useState, useRef, useEffect } from 'react';
import {
    ActivityIndicator,
    AppState,
    Alert,
    Modal,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import AnimatedBackground from '../src/components/layout/AnimatedBackground';
import { ApiKeyResponse, generateApiKey, listApiKeys, revokeApiKey } from '../src/services/api/apiKeyApi';

export default function ConnectedAppsScreen() {
    const router = useRouter();
    const account = useAuthStore((s) => s.session?.user.id);
    const focused = useRef(false);
    const saving = useRef(false);
    const revision = useRef(0);
    const current = () => !!account && account === useAuthStore.getState().session?.user.id;
    const [failed, setFailed] = useState(false);
    const [keys, setKeys] = useState<ApiKeyResponse[]>([]);
    const [loading, setLoading] = useState(true);

    const [showGenerateModal, setShowGenerateModal] = useState(false);
    const [keyName, setKeyName] = useState('');
    const [generating, setGenerating] = useState(false);

    const [revealedKey, setRevealedKey] = useState<string | null>(null);
    const [revealedKeyName, setRevealedKeyName] = useState('');
    const [copied, setCopied] = useState(false);

    useFocusEffect(
        useCallback(() => {
            focused.current = true;
            void loadKeys();
            return () => {
                focused.current = false;
                revision.current++;
                setRevealedKey(null);
            };
        }, [account]),
    );

    useEffect(() => {
        const listener = AppState.addEventListener('change', (state) => {
            if (state !== 'active') {
                setRevealedKey(null);
                revision.current++;
            }
        });
        return () => listener.remove();
    }, []);

    const loadKeys = async () => {
        if (!current() || !account) return;
        const turn = ++revision.current;
        try {
            setLoading(true);
            const res = await listApiKeys();
            if (!current() || turn !== revision.current) return;
            const all = res.data;
            setKeys(all.filter((k) => k.isActive));
            setFailed(false);
            await reconcileDeviceKeys(account, all).catch(() => {
                if (current())
                    Alert.alert(
                        msg('Cihazdaki anahtarlar doğrulanamadı'),
                        msg('Eski kopyaları temizlemek için listeyi tekrar aç.'),
                    );
            });
        } catch {
            if (current() && turn === revision.current) {
                setKeys([]);
                setFailed(true);
            }
        } finally {
            setLoading(false);
        }
    };

    const handleGenerate = async () => {
        const name = keyName.trim();
        if (!name || !current() || !account || saving.current) return;
        saving.current = true;

        setGenerating(true);
        try {
            const res = await generateApiKey(name);
            const { id, key } = res.data;

            // Store plaintext key securely on device so user can view it again
            try {
                await saveDeviceKey(account, id, key);
            } catch {
                try {
                    if (!current()) return;
                    await revokeApiKey(id);
                    Alert.alert(msg('Anahtar saklanamadı'), msg('Oluşturulan anahtar iptal edildi.'));
                } catch {
                    Alert.alert(msg('Anahtar etkin olabilir'), msg('Bağlı uygulamalardan bu anahtarı iptal et.'));
                }
                await loadKeys();
                return;
            }

            if (!current() || !focused.current || AppState.currentState === 'background') return;
            setShowGenerateModal(false);
            setKeyName('');
            setRevealedKeyName(name);
            setRevealedKey(key);
            setCopied(false);
            await loadKeys();
        } catch {
            if (current())
                Alert.alert(
                    msg('Anahtar doğrulanamadı'),
                    msg('Listede yeni bir anahtar varsa kullanmadan önce kontrol et.'),
                );
            await loadKeys();
        } finally {
            saving.current = false;
            setGenerating(false);
        }
    };

    const handleViewKey = async (key: ApiKeyResponse) => {
        if (!account || !current() || !key.isActive) return;
        const turn = revision.current;
        let stored: string | null;
        try {
            const owned = (await listApiKeys()).data;
            if (!current() || turn !== revision.current) return;
            if (!owned.some((k) => k.id === key.id && k.isActive)) {
                await loadKeys();
                return Alert.alert(msg('Bu anahtar artık etkin değil.'));
            }
            stored = await readDeviceKey(account, key.id);
        } catch {
            return Alert.alert(msg('Anahtar doğrulanamadı'), msg('Bağlantını ve cihaz kilidini kontrol et.'));
        }
        if (!current() || !focused.current || turn !== revision.current) return;
        if (stored) {
            setRevealedKeyName(key.name);
            setRevealedKey(stored);
            setCopied(false);
        } else {
            Alert.alert(
                msg('Anahtar bulunamadı'),
                msg('Bu cihazda kopyası yok. Anahtarı iptal edip yenisini oluşturabilirsin.'),
                [{ text: msg('Tamam') }],
            );
        }
    };

    const handleCopy = async () => {
        if (!revealedKey) return;
        try {
            await Clipboard.setStringAsync(revealedKey);
            setCopied(true);
        } catch {
            Alert.alert(msg('Anahtar kopyalanamadı.'));
        }
    };

    const handleRevoke = (key: ApiKeyResponse) => {
        Alert.alert(
            msg('Anahtarı iptal et'),
            msg('“$0” anahtarını kullanan uygulamalar erişimi hemen kaybedecek.', key.name),
            [
                { text: msg('Vazgeç'), style: 'cancel' },
                {
                    text: msg('İptal et'),
                    style: 'destructive',
                    onPress: async () => {
                        try {
                            if (!account || !current()) return;
                            await revokeApiKey(key.id);
                            revision.current++;
                            setRevealedKey(null);
                            await removeDeviceKey(account, key.id).catch(() =>
                                Alert.alert(msg('Anahtar iptal edildi'), msg('Cihazdaki kopya temizlenemedi.')),
                            );
                            setKeys((prev) => prev.filter((k) => k.id !== key.id));
                        } catch {
                            Alert.alert(msg('Anahtar iptal edilemedi. Tekrar dene.'));
                        }
                    },
                },
            ],
        );
    };

    const formatLastUsed = (lastUsedAt: string | null): string => {
        if (!lastUsedAt) return msg('Henüz kullanılmadı');
        const date = new Date(lastUsedAt);
        return msg('Son kullanım $0', date.toLocaleDateString(locale(), { month: 'short', day: 'numeric', year: 'numeric' }));
    };

    return (
        <View style={styles.root}>
            <AnimatedBackground />

            <SafeAreaView edges={['top']} style={{ flex: 1 }}>
                {/* ── HEADER ────────────────────────────────── */}
                <View style={styles.header}>
                    <Pressable
                        onPress={() => router.back()}
                        style={styles.backBtn}
                        className="active:opacity-70"
                    >
                        <Ionicons name="chevron-back" size={24} color={Colors.ink} />
                    </Pressable>
                    <Text style={styles.headerTitle}>{msg('Bağlı uygulamalar')}</Text>
                    <View style={{ width: 40 }} />
                </View>

                <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
                    {/* ── DESCRIPTION ───────────────────────── */}
                    <View style={styles.descCard} className="mb-4">
                        <View className="flex-row items-start gap-3">
                            <Ionicons
                                name="key-outline"
                                size={20}
                                color={Colors.brand}
                                style={{ marginTop: 2 }}
                            />
                            <Text style={styles.descText}>
                                {msg('Bağladığın uygulamalar antrenman tarihini, süresini ve hacmini okuyabilir. Yalnızca güvendiğin uygulamalara anahtar ver.')}
                            </Text>
                        </View>
                    </View>

                    {/* ── API KEYS LIST ─────────────────────── */}
                    <View style={styles.card} className="mb-4">
                        <View className="flex-row items-center justify-between mb-3">
                            <Text style={styles.sectionLabel}>{msg('API anahtarları')}</Text>
                            <Pressable
                                onPress={() => setShowGenerateModal(true)}
                                className="flex-row items-center gap-1 active:opacity-70"
                            >
                                <Ionicons name="add" size={16} color={Colors.brand} />
                                <Text style={styles.addText}>{msg('Oluştur')}</Text>
                            </Pressable>
                        </View>

                        {loading ? (
                            <ActivityIndicator color={Colors.brand} style={{ paddingVertical: 16 }} />
                        ) : failed ? (
                            <Pressable onPress={loadKeys} className="p-4">
                                <Text className="text-brand">{msg('Liste yüklenemedi. Tekrar dene')}</Text>
                            </Pressable>
                        ) : keys.length === 0 ? (
                            <Text style={styles.emptyText} className="py-4 text-center">
                                {msg('Henüz anahtar yok.')}{'\n'}{msg('Uygulama bağlamak için bir anahtar oluştur.')}
                            </Text>
                        ) : (
                            keys.map((key, index) => (
                                <Pressable
                                    key={key.id}
                                    onPress={() => handleViewKey(key)}
                                    style={index < keys.length - 1 ? styles.divider : undefined}
                                    className="flex-row items-center justify-between py-3 active:opacity-70"
                                >
                                    <View style={{ flex: 1 }}>
                                        <Text style={styles.keyName}>{key.name}</Text>
                                        <Text style={styles.keyPrefix}>
                                            {key.keyPrefix}••••••••••••••••••••
                                        </Text>
                                        <Text style={styles.keyMeta}>{formatLastUsed(key.lastUsedAt)}</Text>
                                    </View>
                                    <View className="flex-row items-center gap-3">
                                        <Ionicons name="eye-outline" size={18} color={Colors.muted} />
                                        <Pressable
                                            onPress={(e) => {
                                                e.stopPropagation();
                                                handleRevoke(key);
                                            }}
                                            className="w-8 h-8 items-center justify-center active:opacity-70"
                                        >
                                            <Ionicons name="trash-outline" size={18} color={Colors.negative} />
                                        </Pressable>
                                    </View>
                                </Pressable>
                            ))
                        )}
                    </View>

                    {/* ── HOW TO USE ────────────────────────── */}
                    <View style={styles.card}>
                        <Text style={styles.sectionLabel} className="mb-3">
                            {msg('Nasıl kullanılır?')}
                        </Text>
                        <Text style={styles.howToText}>
                            {msg('1. Yeni bir anahtar oluştur.')}{'\n'}
                            {msg('2. Anahtarı kopyala ve uygulamanın ayarlarına yapıştır.')}{'\n'}
                            {msg('3. Uygulama şu isteği kullanabilir.')}{'\n\n'}
                            <Text style={styles.codeText}>
                                GET /api/public/v1/workouts{'\n'}
                                X-API-Key: {msg('<anahtarın>')}
                            </Text>
                            {'\n\n'}
                            {msg('Antrenman tarihi, süresi ve hacmi döner.')}
                        </Text>
                    </View>
                </ScrollView>
            </SafeAreaView>

            {/* ── GENERATE KEY MODAL ────────────────────────── */}
            <Modal
                visible={showGenerateModal}
                transparent
                animationType="fade"
                onRequestClose={() => setShowGenerateModal(false)}
            >
                <Pressable style={styles.modalOverlay} onPress={() => setShowGenerateModal(false)}>
                    <Pressable style={styles.modalCard} onPress={() => {}}>
                        <Text style={styles.modalTitle}>{msg('Yeni anahtar')}</Text>
                        <Text style={styles.modalSubtitle}>{msg('Bağlayacağın uygulamanın adını yaz.')}</Text>

                        <TextInput
                            value={keyName}
                            onChangeText={setKeyName}
                            placeholder={msg('Örn. Takvim')}
                            placeholderTextColor={Colors.muted}
                            style={styles.modalInput}
                            autoFocus
                            maxLength={100}
                            returnKeyType="done"
                            onSubmitEditing={handleGenerate}
                        />

                        <View className="flex-row gap-3 mt-4">
                            <Pressable
                                onPress={() => {
                                    setShowGenerateModal(false);
                                    setKeyName('');
                                }}
                                style={[styles.modalBtn, styles.modalBtnCancel]}
                                className="active:opacity-70"
                            >
                                <Text style={styles.modalBtnCancelText}>{msg('Vazgeç')}</Text>
                            </Pressable>
                            <Pressable
                                onPress={handleGenerate}
                                style={[
                                    styles.modalBtn,
                                    styles.modalBtnGenerate,
                                    { opacity: keyName.trim() ? 1 : 0.5 },
                                ]}
                                disabled={!keyName.trim() || generating}
                                className="active:opacity-70"
                            >
                                {generating ? (
                                    <ActivityIndicator size="small" color="white" />
                                ) : (
                                    <Text style={styles.modalBtnGenerateText}>{msg('Oluştur')}</Text>
                                )}
                            </Pressable>
                        </View>
                    </Pressable>
                </Pressable>
            </Modal>

            {/* ── REVEAL KEY MODAL ──────────────────────────── */}
            <Modal
                visible={!!revealedKey}
                transparent
                animationType="fade"
                onRequestClose={() => setRevealedKey(null)}
            >
                <Pressable style={styles.modalOverlay} onPress={() => {}}>
                    <View style={styles.modalCard}>
                        <View className="items-center mb-4">
                            <View style={styles.keyIcon}>
                                <Ionicons name="key" size={28} color={Colors.brand} />
                            </View>
                        </View>

                        <Text style={styles.modalTitle}>{revealedKeyName}</Text>
                        <Text style={[styles.modalSubtitle, { marginBottom: 16 }]}>
                            {msg('Kopyalamak için anahtara dokun. Panona erişen uygulamalar bu anahtarı görebilir.')}
                        </Text>

                        <Pressable onPress={handleCopy} style={styles.keyBox} className="active:opacity-80">
                            <Text style={styles.keyBoxText} numberOfLines={2} selectable>
                                {revealedKey}
                            </Text>
                            <Ionicons
                                name={copied ? 'checkmark-circle' : 'copy-outline'}
                                size={20}
                                color={copied ? Colors.positive : Colors.muted}
                            />
                        </Pressable>

                        {copied && <Text style={styles.copiedText}>{msg('Panoya kopyalandı')}</Text>}

                        <Pressable
                            onPress={() => setRevealedKey(null)}
                            style={styles.doneBtn}
                            className="active:opacity-70"
                        >
                            <Text style={styles.modalBtnGenerateText}>{msg('Tamam')}</Text>
                        </Pressable>
                    </View>
                </Pressable>
            </Modal>
        </View>
    );
}

const styles = StyleSheet.create({
    root: {
        flex: 1,
        backgroundColor: Colors.canvas,
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 16,
        paddingVertical: 12,
    },
    backBtn: {
        width: 40,
        height: 40,
        alignItems: 'center',
        justifyContent: 'center',
    },
    headerTitle: {
        color: Colors.ink,
        fontSize: 18,
        fontWeight: '700',
    },
    scrollContent: {
        paddingHorizontal: 16,
        paddingBottom: 40,
        paddingTop: 8,
    },
    descCard: {
        backgroundColor: 'rgba(64,83,223,0.08)',
        borderWidth: 1,
        borderColor: 'rgba(64,83,223,0.2)',
        borderRadius: 16,
        paddingHorizontal: 16,
        paddingVertical: 14,
    },
    descText: {
        color: Colors.muted,
        fontSize: 14,
        lineHeight: 20,
        flex: 1,
    },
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
    addText: {
        color: Colors.brand,
        fontSize: 14,
        fontWeight: '600',
    },
    divider: {
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: Colors.line,
    },
    emptyText: {
        color: Colors.muted,
        fontSize: 14,
        lineHeight: 20,
        textAlign: 'center',
    },
    keyName: {
        color: Colors.ink,
        fontSize: 15,
        fontWeight: '600',
        marginBottom: 2,
    },
    keyPrefix: {
        color: Colors.muted,
        fontSize: 13,
        fontFamily: 'monospace',
        marginBottom: 2,
    },
    keyMeta: {
        color: Colors.muted,
        fontSize: 12,
    },
    howToText: {
        color: Colors.muted,
        fontSize: 14,
        lineHeight: 22,
    },
    codeText: {
        color: Colors.brand,
        fontFamily: 'monospace',
        fontSize: 12,
    },
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.75)',
        justifyContent: 'center',
        alignItems: 'center',
        paddingHorizontal: 24,
    },
    modalCard: {
        backgroundColor: Colors.surface,
        borderWidth: 1,
        borderColor: Colors.line,
        borderRadius: 20,
        padding: 24,
        width: '100%',
    },
    modalTitle: {
        color: Colors.ink,
        fontSize: 18,
        fontWeight: '700',
        marginBottom: 6,
        textAlign: 'center',
    },
    modalSubtitle: {
        color: Colors.muted,
        fontSize: 14,
        textAlign: 'center',
        marginBottom: 20,
        lineHeight: 20,
    },
    modalInput: {
        backgroundColor: Colors.surface,
        borderWidth: 1,
        borderColor: Colors.line,
        borderRadius: 12,
        paddingHorizontal: 16,
        paddingVertical: 12,
        color: Colors.ink,
        fontSize: 16,
    },
    modalBtn: {
        flex: 1,
        paddingVertical: 13,
        borderRadius: 12,
        alignItems: 'center',
        justifyContent: 'center',
    },
    modalBtnCancel: {
        backgroundColor: Colors.surface,
    },
    modalBtnCancelText: {
        color: Colors.muted,
        fontSize: 15,
        fontWeight: '600',
    },
    modalBtnGenerate: {
        backgroundColor: Colors.brand,
    },
    modalBtnGenerateText: {
        color: Colors.ink,
        fontSize: 15,
        fontWeight: '700',
    },
    doneBtn: {
        marginTop: 16,
        paddingVertical: 13,
        borderRadius: 12,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: Colors.brand,
    },
    keyIcon: {
        width: 60,
        height: 60,
        borderRadius: 30,
        backgroundColor: 'rgba(64,83,223,0.15)',
        alignItems: 'center',
        justifyContent: 'center',
    },
    keyBox: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        backgroundColor: Colors.surface,
        borderWidth: 1,
        borderColor: Colors.line,
        borderRadius: 12,
        paddingHorizontal: 14,
        paddingVertical: 12,
        gap: 10,
    },
    keyBoxText: {
        color: Colors.brand,
        fontFamily: 'monospace',
        fontSize: 13,
        flex: 1,
    },
    copiedText: {
        color: Colors.positive,
        fontSize: 13,
        textAlign: 'center',
        marginTop: 8,
    },
});
