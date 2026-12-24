import { msg } from '../i18n/language';
import { useState } from 'react';
import { Modal, Pressable, ScrollView, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors } from '../constants/theme';
import { ChatHistory, SharingChoice, TrainingPreview, trainingPreview } from '../services/api/aiApi';

interface Props {
    message: string;
    history: ChatHistory;
    localCount: number;
    pendingCount: number;
    prior?: SharingChoice;
    onClose: () => void;
    onSend: (choice: SharingChoice) => void;
}

export default function CoachReview({
    message,
    history,
    localCount,
    pendingCount,
    prior,
    onClose,
    onSend,
}: Props) {
    const [includeHistory, setIncludeHistory] = useState(prior?.history ?? false);
    const [training, setTraining] = useState<TrainingPreview | undefined>(prior?.training);
    const [loading, setLoading] = useState(false);
    const [failed, setFailed] = useState(false);

    const review = async () => {
        if (loading || prior) return;
        if (training) {
            setTraining(undefined);
            return;
        }
        setLoading(true);
        setFailed(false);
        try {
            setTraining(await trainingPreview());
        } catch {
            setFailed(true);
        } finally {
            setLoading(false);
        }
    };

    return (
        <Modal visible animationType="slide" onRequestClose={onClose}>
            <SafeAreaView style={{ flex: 1, backgroundColor: Colors.canvas }}>
                <View className="flex-row items-center justify-between px-5 py-3">
                    <Text className="font-outfit-bold text-ink text-xl">{msg('Gemini ile paylaşım')}</Text>
                    <Pressable accessibilityRole="button" onPress={onClose} className="py-3 px-2">
                        <Text className="text-brand font-outfit-semibold">{msg('Vazgeç')}</Text>
                    </Pressable>
                </View>
                <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 24 }}>
                    <Text className="text-muted text-base mb-3">
                        {msg('Seçtiğin içerik Apex sunucusu üzerinden Gemini’ye gidecek. Profilin, vücut ölçümlerin ve özel hareket adların otomatik eklenmez. Yazdığın kişisel bilgileri göndermeden önce kontrol et.')}
                    </Text>
                    {prior && (
                        <Text className="text-ink mb-3">
                            {msg('Aynı mesajı önceki seçiminle yeniden deniyorsun. Farklı içerik için yeni sohbet aç.')}
                        </Text>
                    )}
                    <View className="bg-surface rounded-2xl p-4 mb-4">
                        <Text className="font-outfit-semibold text-muted">{msg('Mesajın')}</Text>
                        <Text selectable className="text-ink text-base mt-1">
                            {message}
                        </Text>
                    </View>
                    {!!history.length && (
                        <View className="bg-surface rounded-2xl p-4 mb-4">
                            <View className="flex-row items-center justify-between gap-3">
                                <Text className="text-ink font-outfit-semibold flex-1">
                                    {msg('Son')} {history.length} {msg('mesajı ekle')}
                                </Text>
                                <Switch
                                    accessibilityLabel={msg('Önceki mesajları ekle')}
                                    disabled={!!prior}
                                    value={includeHistory}
                                    onValueChange={setIncludeHistory}
                                    trackColor={{ true: Colors.brand }}
                                />
                            </View>
                            <Text className="text-muted mt-2">
                                {msg('Her mesajın ilk 2.000 karakteri paylaşılabilir. Önceki yanıtlarda antrenman verileri bulunabilir.')}
                            </Text>
                            {includeHistory &&
                                history.map((entry, index) => (
                                    <View key={index} className="mt-3">
                                        <Text className="font-outfit-semibold text-brand">
                                            {entry.role === 'user' ? msg('Sen') : msg('Apex Koç')}
                                        </Text>
                                        <Text selectable className="text-ink">
                                            {entry.text}
                                        </Text>
                                    </View>
                                ))}
                        </View>
                    )}
                    <View className="bg-surface rounded-2xl p-4 mb-4">
                        <Text className="text-ink font-outfit-semibold">{msg('Son 7 günün antrenmanları')}</Text>
                        <Text className="text-muted mt-2">
                            {msg('Cihazda')} {localCount} {msg('seans, eşitleme sırasında')} {pendingCount} {msg('işlem var. Özet yalnızca sunucudaki son 20 seansı kapsayabilir.')}
                        </Text>
                        {!prior && (
                            <Pressable
                                disabled={loading}
                                onPress={review}
                                accessibilityRole="button"
                                className="py-3"
                            >
                                <Text className="text-brand font-outfit-semibold">
                                    {training
                                        ? msg('Özeti çıkar')
                                        : loading
                                          ? msg('Özet hazırlanıyor…')
                                          : failed
                                            ? msg('Tekrar dene')
                                            : msg('Sunucudaki özeti getir ve ekle')}
                                </Text>
                            </Pressable>
                        )}
                        {failed && <Text className="text-ink">{msg('Özet alınamadı. Antrenmanlar eklenmedi.')}</Text>}
                        {training ? (
                            <>
                                <Text className="text-brand font-outfit-semibold">
                                    {training.workoutsAnalyzed} {msg('seans eklendi')}
                                    {training.partial ? ' ' + msg('· Kısmi özet') : ''}
                                </Text>
                                <Text selectable className="text-ink mt-2 leading-6">
                                    {training.text}
                                </Text>
                            </>
                        ) : (
                            <Text className="text-muted mt-2">{msg('Antrenman özeti paylaşılmayacak.')}</Text>
                        )}
                    </View>
                    <Text className="text-muted">
                        {msg('Sohbet bu cihazda kalır. Aynı isteği tekrar işlememek için Apex, yanıtı ve istek parmak izini yaklaşık 24 saat saklar. Cihazdan silmek bu kopyayı veya Google’ın kayıtlarını silmez. Google’ın saklama koşulları kullanılan Gemini hizmetine bağlıdır.')}
                    </Text>
                </ScrollView>
                <Pressable
                    accessibilityRole="button"
                    disabled={loading}
                    onPress={() => onSend({ history: includeHistory, training })}
                    className="bg-brand mx-5 my-3 p-4 rounded-full items-center"
                    style={{ opacity: loading ? 0.5 : 1 }}
                >
                    <Text className="text-white font-outfit-semibold text-base">
                        {training
                            ? msg('Özetle birlikte gönder')
                            : includeHistory
                              ? msg('Sohbeti gönder')
                              : msg('Yalnızca mesajı gönder')}
                    </Text>
                </Pressable>
            </SafeAreaView>
        </Modal>
    );
}
