import { msg, locale } from '../../src/i18n/language';
import { useLanguage } from '../../src/i18n/useLanguage';
import { Colors } from '../../src/constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
    Alert,
    Animated,
    FlatList,
    Keyboard,
    Modal,
    Platform,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    View,
} from 'react-native';
import Markdown from 'react-native-markdown-display';
import { SafeAreaView } from 'react-native-safe-area-context';
import CoachReview from '../../src/components/CoachReview';
import { useAuthStore } from '../../src/store/authStore';
import { HttpError } from '../../src/services/api/client';
import { boundedHistory, sendChatMessage, SharingChoice } from '../../src/services/api/aiApi';
import db, { owner } from '../../src/services/storage/database';

import {
    deleteConversation,
    getConversationMessages,
    getAllConversations,
    pendingChoice,
    beginTurn,
    finishTurn,
} from '../../src/services/storage/chatStorage';
import { ChatMessage, ChatConversation } from '../../src/types/chat.types';

/* ── constants ─────────────────────────────────────── */

const AI_COLOR = Colors.brand;

interface QuickAction {
    label: string;
    prompt: string;
}

/* ── Thinking dots component ───────────────────────── */

function ThinkingDots() {
    const dots = [
        useRef(new Animated.Value(0)).current,
        useRef(new Animated.Value(0)).current,
        useRef(new Animated.Value(0)).current,
    ];

    useEffect(() => {
        const animations = dots.map((dot, i) =>
            Animated.loop(
                Animated.sequence([
                    Animated.delay(i * 200),
                    Animated.timing(dot, { toValue: 1, duration: 400, useNativeDriver: true }),
                    Animated.timing(dot, { toValue: 0, duration: 400, useNativeDriver: true }),
                    Animated.delay((dots.length - i - 1) * 200),
                ]),
            ),
        );
        animations.forEach((a) => a.start());
        return () => animations.forEach((a) => a.stop());
    }, []);

    return (
        <View style={dotStyles.container}>
            <Text style={dotStyles.label}>{msg('Düşünüyor')}</Text>
            {dots.map((dot, i) => (
                <Animated.Text
                    key={i}
                    style={[
                        dotStyles.dot,
                        {
                            opacity: dot,
                            transform: [
                                { translateY: dot.interpolate({ inputRange: [0, 1], outputRange: [0, -4] }) },
                            ],
                        },
                    ]}
                >
                    ·
                </Animated.Text>
            ))}
        </View>
    );
}

const dotStyles = StyleSheet.create({
    container: { flexDirection: 'row', alignItems: 'flex-end', gap: 2, paddingVertical: 4 },
    label: { color: Colors.muted, fontSize: 14, fontFamily: 'Outfit_400Regular', marginRight: 2 },
    dot: { color: AI_COLOR, fontSize: 22, lineHeight: 22 },
});

/* ── component ─────────────────────────────────────── */

export default function CoachScreen() {
    useLanguage();
    const QUICK_ACTIONS: QuickAction[] = [
        {
            label: msg('Haftamı değerlendir'),
            prompt: msg('Bu haftaki antrenmanlarımı değerlendir. Neler iyi gitti, neleri değiştirebilirim?'),
        },
        {
            label: msg('Sıradaki antrenman'),
            prompt: msg('Geçmişime göre sıradaki antrenmanda hangi kas gruplarını çalıştırabilirim? Neden?'),
        },
        { label: msg('Yorgunluk belirtileri'), prompt: msg('Son antrenmanlarımda yorgunluk işaretleri var mı?') },
        { label: msg('Haftalık hacmim'), prompt: msg('Haftalık antrenman hacmimi kas gruplarına göre değerlendir.') },
        { label: msg('Toparlanma önerileri'), prompt: msg('Son antrenmanlarıma göre toparlanmam için ne önerirsin?') },
    ];
    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const [conversationId, setConversationId] = useState<string | null>(null);
    const [inputText, setInputText] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [keyboardHeight, setKeyboardHeight] = useState(0);
    const flatListRef = useRef<FlatList>(null);
    const sending = useRef(false);
    const source = db;
    const current = () => source === db && !!owner && owner === useAuthStore.getState().session?.user.id;
    const [ready, setReady] = useState(false);
    const [conversations, setConversations] = useState<ChatConversation[] | null>(null);
    const [review, setReview] = useState<{
        message: string;
        retry?: ChatMessage;
        prior?: SharingChoice;
        history: ReturnType<typeof boundedHistory>;
        localCount: number;
        pendingCount: number;
    } | null>(null);
    const unanswered = messages.at(-1)?.role === 'user';
    const busy = !ready || isLoading;

    useEffect(() => {
        const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
        const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
        const showSub = Keyboard.addListener(showEvent, (e) => setKeyboardHeight(e.endCoordinates.height));
        const hideSub = Keyboard.addListener(hideEvent, () => setKeyboardHeight(0));
        return () => {
            showSub.remove();
            hideSub.remove();
        };
    }, []);

    useEffect(() => {
        let mounted = true;
        (async () => {
            try {
                const [latest] = await getAllConversations();
                if (!latest || !current() || !mounted) return;
                const items = await getConversationMessages(latest.id);
                if (!current() || !mounted) return;
                setConversationId(latest.id);
                setMessages(items);
                if (items.at(-1)?.role === 'user') setError(msg('Yanıt bekleyen mesajı incele ve tekrar dene.'));
            } catch {
                if (mounted) Alert.alert(msg('Son sohbet açılamadı.'));
            } finally {
                if (mounted) setReady(true);
            }
        })();
        return () => {
            mounted = false;
        };
    }, []);

    const handleNewChat = () => {
        if (busy || sending.current) return;
        setConversationId(null);
        setMessages([]);
        setInputText('');
        setError(null);
        setConversations(null);
    };

    const openHistory = async () => {
        if (!current() || busy) return;
        try {
            setConversations(await getAllConversations());
        } catch {
            Alert.alert(msg('Sohbetler açılamadı.'));
        }
    };
    const openConversation = async (id: string) => {
        if (!current() || busy) return;
        try {
            const items = await getConversationMessages(id);
            if (!current()) return;
            setConversationId(id);
            setMessages(items);
            setInputText('');
            setError(items.at(-1)?.role === 'user' ? msg('Yanıt bekleyen mesajı incele ve tekrar dene.') : null);
            setConversations(null);
        } catch {
            Alert.alert(msg('Sohbet açılamadı.'));
        }
    };
    const remove = (id: string) =>
        Alert.alert(
            msg('Sohbeti cihazdan sil'),
            msg('Bu hesabın seçili sohbeti ve gönderilmemiş istekleri bu cihazdan silinecek. Sunucudaki tekrar deneme kopyası yaklaşık 24 saatte temizlenir.'),
            [
                { text: msg('Vazgeç'), style: 'cancel' },
                {
                    text: msg('Sil'),
                    style: 'destructive',
                    onPress: async () => {
                        if (!current() || sending.current) return;
                        try {
                            await deleteConversation(id);
                            if (!current()) return;
                            if (id === conversationId) handleNewChat();
                            else setConversations((list) => list?.filter((c) => c.id !== id) ?? null);
                        } catch {
                            Alert.alert(msg('Sohbet silinemedi.'));
                        }
                    },
                },
            ],
        );

    // Opening or dismissing this sheet performs no network operation.
    const handleSend = (text?: string, retry?: ChatMessage) => {
        const message = (text ?? inputText).trim();
        if (!message || busy || sending.current || review || !current() || (unanswered && !retry)) return;
        Keyboard.dismiss();
        try {
            const since = new Date(Date.now() - 7 * 86400000).toISOString();
            const localCount =
                db.getFirstSync<{ n: number }>(
                    'SELECT count(*) n FROM workout_sessions WHERE startTime BETWEEN ? AND ?',
                    since,
                    new Date().toISOString(),
                )?.n ?? 0;
            const pendingCount =
                db.getFirstSync<{ n: number }>("SELECT count(*) n FROM pending WHERE kind='workout'")?.n ?? 0;
            const prior = retry ? pendingChoice(retry.id) : undefined;
            const history = boundedHistory(
                (retry ? messages.slice(0, -1) : messages).map((m) => ({ role: m.role, text: m.content })),
            );
            setReview({ message, retry, prior, history, localCount, pendingCount });
        } catch {
            Alert.alert(msg('Paylaşım içeriği hazırlanamadı. Mesaj gönderilmedi.'));
        }
    };

    const approve = async (choice: SharingChoice) => {
        if (!review || !current() || sending.current) return;
        sending.current = true;
        setReview(null);
        setIsLoading(true);
        setError(null);
        let prompt: ChatMessage | undefined;
        try {
            prompt = beginTurn(conversationId, review.message, choice, review.retry);
            setConversationId(prompt.conversationId);
            if (!review.retry) setMessages([...messages, prompt]);
            setInputText('');
            const response = await sendChatMessage(
                prompt.content,
                choice.history ? review.history : [],
                choice.training,
                prompt.id,
            );
            if (!current()) return;
            const answer = finishTurn(prompt, response.data.message);
            setMessages((prev) => [...prev, answer]);
        } catch (error) {
            if (!current()) return;
            if (!prompt) {
                Alert.alert(msg('Mesaj kaydedilemedi'), msg('İstek gönderilmedi. Cihazda yer açıp tekrar dene.'));
                if (review.retry) setError(msg('Bekleyen mesajı yeniden incele.'));
            } else if (error instanceof HttpError && error.status === 409) {
                setError(msg('İstek işleniyor veya özet değişti. Tekrar kontrol et. Sorun sürerse yeni sohbet aç.'));
            } else if (error instanceof HttpError && error.status === 429) {
                setError(msg('İstek sınırına ulaştın. Biraz bekleyip yeniden dene.'));
            } else setError(msg('Yanıt alınamadı. Aynı mesajı inceleyip tekrar dene.'));
        } finally {
            sending.current = false;
            setIsLoading(false);
        }
    };
    const handleRetry = () => {
        const last = messages.at(-1);
        if (last?.role === 'user') handleSend(last.content, last);
    };

    const scrollToEnd = useCallback(() => {
        setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 100);
    }, []);

    useEffect(() => {
        if (messages.length > 0) scrollToEnd();
    }, [messages.length, scrollToEnd]);

    /* ── render helpers ─────────────────────────────── */

    const renderMessage = useCallback(({ item }: { item: ChatMessage }) => {
        const isUser = item.role === 'user';

        if (isUser) {
            return (
                <View style={styles.userMsgWrapper}>
                    <View style={styles.userBubble}>
                        <Text style={styles.userText}>{item.content}</Text>
                    </View>
                </View>
            );
        }

        return (
            <View style={styles.aiMsgWrapper}>
                <View style={styles.aiAvatarRow}>
                    <View style={styles.aiAvatar}>
                        <Ionicons name="sparkles" size={13} color={AI_COLOR} />
                    </View>
                    <Text style={styles.aiLabel}>{msg('Apex Koç')}</Text>
                </View>
                <View style={styles.aiContent}>
                    <Markdown style={markdownStyles} onLinkPress={() => false} rules={{ image: () => null }}>
                        {item.content}
                    </Markdown>
                </View>
            </View>
        );
    }, []);

    const renderEmptyState = () => (
        <View style={styles.emptyState}>
            <View style={styles.emptyIconWrapper}>
                <Ionicons name="sparkles" size={32} color={AI_COLOR} />
            </View>
            <Text style={styles.emptyTitle}>{msg('Apex Koç')}</Text>
            <Text style={styles.emptySubtitle}>{msg('Bugün neyi konuşalım?')}</Text>
            <View style={styles.quickActionsContainer}>
                <View style={styles.quickActionsRow}>
                    {QUICK_ACTIONS.slice(0, 2).map((action) => (
                        <Pressable
                            key={action.label}
                            style={[styles.quickChip, { flex: 1 }]}
                            onPress={() => handleSend(action.prompt)}
                        >
                            <Text style={styles.quickChipText}>{action.label}</Text>
                        </Pressable>
                    ))}
                </View>
                <View style={styles.quickActionsRow}>
                    {QUICK_ACTIONS.slice(2, 4).map((action) => (
                        <Pressable
                            key={action.label}
                            style={[styles.quickChip, { flex: 1 }]}
                            onPress={() => handleSend(action.prompt)}
                        >
                            <Text style={styles.quickChipText}>{action.label}</Text>
                        </Pressable>
                    ))}
                </View>
                <Pressable
                    style={[styles.quickChip, { alignSelf: 'center', paddingHorizontal: 24 }]}
                    onPress={() => handleSend(QUICK_ACTIONS[4].prompt)}
                >
                    <Text style={styles.quickChipText}>{QUICK_ACTIONS[4].label}</Text>
                </Pressable>
            </View>
        </View>
    );

    const renderInputQuickActions = () => {
        if (messages.length === 0 || inputText.length > 0 || busy || unanswered) return null;
        return (
            <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.inputChipsContainer}
            >
                {QUICK_ACTIONS.map((action) => (
                    <Pressable
                        key={action.label}
                        style={styles.inputChip}
                        onPress={() => handleSend(action.prompt)}
                    >
                        <Text style={styles.inputChipText}>{action.label}</Text>
                    </Pressable>
                ))}
            </ScrollView>
        );
    };

    const inputBottomPadding = Platform.OS === 'ios' && keyboardHeight > 0 ? keyboardHeight + 8 : 12;

    /* ── main render ────────────────────────────────── */

    return (
        <SafeAreaView style={styles.container} edges={['top']}>
            {!!review && <CoachReview {...review} onClose={() => setReview(null)} onSend={approve} />}
            <Modal
                visible={!!conversations}
                onRequestClose={() => setConversations(null)}
                animationType="slide"
            >
                <SafeAreaView style={styles.container}>
                    <View style={styles.header}>
                        <Text style={styles.headerTitle}>{msg('Sohbetler')}</Text>
                        <Pressable
                            accessibilityRole="button"
                            className="py-3 px-2"
                            onPress={() => setConversations(null)}
                        >
                            <Text className="text-brand">{msg('Kapat')}</Text>
                        </Pressable>
                    </View>
                    <FlatList
                        data={conversations ?? []}
                        keyExtractor={(item) => item.id}
                        contentContainerStyle={{ padding: 20 }}
                        ListEmptyComponent={<Text className="text-muted">{msg('Bu cihazda kayıtlı sohbet yok.')}</Text>}
                        renderItem={({ item }) => (
                            <View className="flex-row items-center mb-3 bg-surface rounded-2xl">
                                <Pressable
                                    className="flex-1 p-4"
                                    accessibilityRole="button"
                                    onPress={() => openConversation(item.id)}
                                >
                                    <Text numberOfLines={2} className="text-ink font-outfit-semibold">
                                        {item.title}
                                    </Text>
                                    <Text className="text-muted">
                                        {new Date(item.updatedAt).toLocaleDateString(locale())}
                                    </Text>
                                </Pressable>
                                <Pressable
                                    className="p-4"
                                    accessibilityRole="button"
                                    accessibilityLabel={item.title + ' ' + msg('sohbetini sil')}
                                    onPress={() => remove(item.id)}
                                >
                                    <Ionicons name="trash-outline" size={21} color={Colors.negative} />
                                </Pressable>
                            </View>
                        )}
                    />
                </SafeAreaView>
            </Modal>
            {/* ── HEADER ─────────────────────────────── */}
            <View style={styles.header}>
                <View style={styles.headerLeft}>
                    <View style={styles.headerIconBadge}>
                        <Ionicons name="sparkles" size={16} color={AI_COLOR} />
                    </View>
                    <View>
                        <Text style={styles.headerTitle}>{msg('Apex Koç')}</Text>
                        <Text style={styles.headerSub}>{msg('Gemini destekli')}</Text>
                    </View>
                </View>
                <View className="flex-row gap-2">
                    <Pressable
                        disabled={busy}
                        accessibilityRole="button"
                        accessibilityLabel={msg('Sohbet geçmişi')}
                        onPress={openHistory}
                        style={styles.headerActionBtn}
                    >
                        <Ionicons name="time-outline" size={21} color={Colors.muted} />
                    </Pressable>
                    <Pressable
                        disabled={busy}
                        accessibilityRole="button"
                        accessibilityLabel={msg('Yeni sohbet')}
                        onPress={handleNewChat}
                        hitSlop={8}
                        style={styles.headerActionBtn}
                    >
                        <Ionicons name="create-outline" size={20} color={Colors.muted} />
                    </Pressable>
                </View>
            </View>

            <View style={styles.flex1}>
                {messages.length === 0 && !isLoading ? (
                    <ScrollView contentContainerStyle={{ flexGrow: 1 }} keyboardShouldPersistTaps="handled">
                        {renderEmptyState()}
                    </ScrollView>
                ) : (
                    <FlatList
                        ref={flatListRef}
                        data={messages}
                        renderItem={renderMessage}
                        keyExtractor={(item) => item.id}
                        contentContainerStyle={styles.messagesList}
                        onContentSizeChange={scrollToEnd}
                        showsVerticalScrollIndicator={false}
                        keyboardDismissMode="on-drag"
                        ListFooterComponent={
                            <>
                                {isLoading && (
                                    <View style={styles.aiMsgWrapper}>
                                        <View style={styles.aiAvatarRow}>
                                            <View style={styles.aiAvatar}>
                                                <Ionicons name="sparkles" size={13} color={AI_COLOR} />
                                            </View>
                                            <Text style={styles.aiLabel}>{msg('Apex Koç')}</Text>
                                        </View>
                                        <View style={styles.aiContent}>
                                            <ThinkingDots />
                                        </View>
                                    </View>
                                )}
                                {error && (
                                    <Pressable onPress={handleRetry} style={styles.errorContainer}>
                                        <Ionicons name="alert-circle" size={16} color={Colors.negative} />
                                        <Text style={styles.errorText}>{error}</Text>
                                    </Pressable>
                                )}
                            </>
                        }
                    />
                )}

                {/* ── INPUT AREA ──────────────────────── */}
                <View style={[styles.inputArea, { paddingBottom: inputBottomPadding }]}>
                    {renderInputQuickActions()}
                    <View style={styles.inputRow}>
                        <TextInput
                            style={styles.textInput}
                            placeholder={unanswered ? msg('Önce bekleyen mesajı kontrol et') : msg('Apex Koç’a yaz…')}
                            placeholderTextColor={Colors.muted}
                            value={inputText}
                            onChangeText={setInputText}
                            multiline
                            maxLength={2000}
                            editable={!busy && !unanswered}
                        />
                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={msg('Mesajı incele')}
                            onPress={() => handleSend()}
                            disabled={!inputText.trim() || busy || unanswered}
                            style={[
                                styles.sendButton,
                                (!inputText.trim() || busy || unanswered) && styles.sendButtonDisabled,
                            ]}
                        >
                            <Ionicons
                                name="arrow-up"
                                size={18}
                                color={!inputText.trim() || busy || unanswered ? Colors.muted : Colors.surface}
                            />
                        </Pressable>
                    </View>
                    <Text style={styles.disclaimer}>
                        {msg('Göndermeden önce Gemini ile paylaşacağın bilgileri seç. Yanıtları doğrula.')}
                    </Text>
                </View>
            </View>
        </SafeAreaView>
    );
}

/* ── styles ────────────────────────────────────────── */

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: Colors.canvas },
    flex1: { flex: 1 },

    /* header */
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 16,
        paddingVertical: 12,
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: Colors.line,
    },
    headerLeft: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
    },
    headerIconBadge: {
        width: 34,
        height: 34,
        borderRadius: 10,
        backgroundColor: 'rgba(64,83,223,0.12)',
        borderWidth: 1,
        borderColor: 'rgba(64,83,223,0.2)',
        alignItems: 'center',
        justifyContent: 'center',
    },
    headerTitle: {
        fontSize: 16,
        fontFamily: 'Outfit_700Bold',
        color: Colors.ink,
        lineHeight: 20,
    },
    headerSub: {
        fontSize: 11,
        fontFamily: 'Outfit_400Regular',
        color: Colors.muted,
        lineHeight: 14,
    },
    headerActionBtn: {
        width: 36,
        height: 36,
        borderRadius: 10,
        backgroundColor: Colors.surface,
        borderWidth: 1,
        borderColor: Colors.line,
        alignItems: 'center',
        justifyContent: 'center',
    },

    /* empty state */
    emptyState: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 32,
    },
    emptyIconWrapper: {
        width: 72,
        height: 72,
        borderRadius: 22,
        backgroundColor: 'rgba(64, 83, 223, 0.1)',
        borderWidth: 1,
        borderColor: 'rgba(64, 83, 223, 0.25)',
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 20,
        shadowColor: Colors.brand,
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.45,
        shadowRadius: 20,
        elevation: 10,
    },
    emptyTitle: {
        fontSize: 22,
        fontFamily: 'Outfit_700Bold',
        color: Colors.ink,
        marginBottom: 6,
    },
    emptySubtitle: {
        fontSize: 14,
        fontFamily: 'Outfit_400Regular',
        color: Colors.muted,
        textAlign: 'center',
        marginBottom: 32,
    },
    quickActionsContainer: {
        width: '100%',
        gap: 8,
    },
    quickActionsRow: {
        flexDirection: 'row',
        gap: 8,
    },
    quickChip: {
        paddingHorizontal: 10,
        paddingVertical: 10,
        borderRadius: 12,
        backgroundColor: Colors.surface,
        borderWidth: 1,
        borderColor: Colors.line,
        alignItems: 'center',
        justifyContent: 'center',
    },
    quickChipText: {
        fontSize: 12,
        fontFamily: 'Outfit_500Medium',
        color: Colors.muted,
        textAlign: 'center',
    },

    /* messages */
    messagesList: {
        paddingTop: 12,
        paddingBottom: 8,
    },
    /* User message */
    userMsgWrapper: {
        alignItems: 'flex-end',
        paddingHorizontal: 16,
        marginBottom: 20,
    },
    userBubble: {
        backgroundColor: Colors.soft,
        borderRadius: 18,
        borderBottomRightRadius: 4,
        paddingHorizontal: 16,
        paddingVertical: 10,
        maxWidth: '80%',
        borderWidth: 1,
        borderColor: Colors.line,
    },
    userText: {
        color: Colors.ink,
        fontSize: 15,
        fontFamily: 'Outfit_400Regular',
        lineHeight: 22,
    },
    /* AI message */
    aiMsgWrapper: {
        paddingHorizontal: 16,
        marginBottom: 24,
    },
    aiAvatarRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        marginBottom: 10,
    },
    aiAvatar: {
        width: 26,
        height: 26,
        borderRadius: 8,
        backgroundColor: 'rgba(64, 83, 223, 0.12)',
        borderWidth: 1,
        borderColor: 'rgba(64,83,223,0.2)',
        alignItems: 'center',
        justifyContent: 'center',
    },
    aiLabel: {
        color: Colors.muted,
        fontSize: 12,
        fontFamily: 'Outfit_600SemiBold',
        letterSpacing: 0.3,
    },
    aiContent: {
        paddingLeft: 34,
    },

    /* error */
    errorContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 16,
        paddingVertical: 8,
        paddingLeft: 50,
    },
    errorText: {
        fontSize: 13,
        fontFamily: 'Outfit_400Regular',
        color: Colors.negative,
    },

    /* input */
    inputArea: {
        paddingHorizontal: 16,
        paddingTop: 10,
        borderTopWidth: StyleSheet.hairlineWidth,
        borderTopColor: Colors.line,
    },
    inputChipsContainer: {
        paddingBottom: 8,
        gap: 6,
    },
    inputChip: {
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 10,
        backgroundColor: Colors.surface,
        borderWidth: 1,
        borderColor: Colors.line,
    },
    inputChipText: {
        fontSize: 12,
        fontFamily: 'Outfit_500Medium',
        color: Colors.muted,
    },
    inputRow: {
        flexDirection: 'row',
        alignItems: 'flex-end',
        gap: 10,
    },
    textInput: {
        flex: 1,
        minHeight: 44,
        maxHeight: 120,
        backgroundColor: Colors.surface,
        borderRadius: 14,
        paddingHorizontal: 16,
        paddingTop: 12,
        paddingBottom: 12,
        fontSize: 15,
        fontFamily: 'Outfit_400Regular',
        color: Colors.ink,
        borderWidth: 1,
        borderColor: Colors.line,
    },
    sendButton: {
        width: 44,
        height: 44,
        borderRadius: 12,
        backgroundColor: Colors.brand,
        alignItems: 'center',
        justifyContent: 'center',
    },
    sendButtonDisabled: {
        backgroundColor: Colors.surface,
        borderWidth: 1,
        borderColor: Colors.line,
    },
    disclaimer: {
        color: Colors.muted,
        fontSize: 11,
        fontFamily: 'Outfit_400Regular',
        textAlign: 'center',
        marginTop: 8,
    },
});

const markdownStyles = {
    body: { color: Colors.ink, fontFamily: 'Outfit_400Regular', fontSize: 15, lineHeight: 24 },
    heading1: { color: Colors.ink, fontFamily: 'Outfit_700Bold', fontSize: 18, marginTop: 10, marginBottom: 4 },
    heading2: { color: Colors.ink, fontFamily: 'Outfit_700Bold', fontSize: 16, marginTop: 8, marginBottom: 4 },
    heading3: {
        color: AI_COLOR,
        fontFamily: 'Outfit_600SemiBold',
        fontSize: 15,
        marginTop: 6,
        marginBottom: 2,
    },
    strong: { fontFamily: 'Outfit_700Bold', color: Colors.ink },
    em: { fontFamily: 'Outfit_400Regular', fontStyle: 'italic' as const },
    bullet_list: { marginVertical: 4 },
    ordered_list: { marginVertical: 4 },
    list_item: { marginVertical: 2 },
    bullet_list_icon: { color: AI_COLOR, marginTop: 6 },
    code_inline: {
        backgroundColor: 'rgba(64,83,223,0.08)',
        color: AI_COLOR,
        borderRadius: 4,
        paddingHorizontal: 4,
    },
    fence: { backgroundColor: Colors.line, borderRadius: 10, padding: 12, marginVertical: 6 },
    blockquote: { borderLeftWidth: 3, borderLeftColor: AI_COLOR, paddingLeft: 12, marginLeft: 0, opacity: 0.8 },
    paragraph: { marginVertical: 3 },
    hr: { backgroundColor: Colors.surface, height: 1, marginVertical: 12 },
};
