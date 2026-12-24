import { msg } from '../i18n/language';
import { getTemplateById } from '../services/storage/templateStorage';

import { useState } from 'react';
import { View, Text, Pressable, Alert } from 'react-native';
import { useRouter } from 'expo-router';
import type { WorkoutTemplate } from '../types/workout.types';
import { useWorkoutSession } from '../hooks/useWorkoutSession';
import { Colors as C } from '../constants/theme';
import { shorten } from '../utils/shortPlan';

export default function ShortPlan({ plan, names }: { plan: WorkoutTemplate; names: string[] }) {
    const router = useRouter();
    const [open, setOpen] = useState(false);
    const [minutes, setMinutes] = useState(25);
    const [locked, setLocked] = useState<string[]>([]);
    const { startWorkout } = useWorkoutSession();
    const preview = shorten(plan.exercises, locked, minutes);
    const start = async () => {
        const current = await getTemplateById(plan.id).catch(() => null);
        if (current?.updatedAt !== plan.updatedAt) {
            Alert.alert(msg('Plan değişti'), msg('Son sürümü görmek için planı yeniden aç.'));
            return;
        }
        if (!preview.fits) return;
        if (startWorkout(plan.name + ' ' + msg('· Kısa'), { ...plan, exercises: preview.items }))
            router.replace('/(tabs)/workout');
        else Alert.alert(msg('Devam eden antrenmanını tamamladıktan sonra yeni bir plan başlatabilirsin.'));
    };
    return (
        <View style={{ backgroundColor: C.soft, padding: 14, borderRadius: 16, marginBottom: 18 }}>
            <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded: open }}
                style={{ minHeight: 48, justifyContent: 'center' }}
                onPress={() => setOpen(!open)}
            >
                <Text style={{ color: C.brand, fontFamily: 'Outfit_600SemiBold' }}>
                    {open ? msg('Kısa planı kapat') : msg('Bugün daha az vaktim var')}
                </Text>
                <Text style={{ color: C.muted }}>{msg('Tahmini süre ·')} {preview.before} {msg('dk')}</Text>
            </Pressable>
            {open && (
                <View style={{ gap: 10 }}>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 5 }}>
                        {[15, 25, 35, 45].map((n) => (
                            <Pressable
                                key={n}
                                accessibilityRole="button"
                                accessibilityState={{ selected: n === minutes }}
                                onPress={() => setMinutes(n)}
                                style={{
                                    paddingHorizontal: 9,
                                    minHeight: 48,
                                    justifyContent: 'center',
                                    borderRadius: 14,
                                    backgroundColor: n === minutes ? C.brand : C.surface,
                                }}
                            >
                                <Text style={{ color: n === minutes ? C.canvas : C.ink }}>{n} {msg('dk')}</Text>
                            </Pressable>
                        ))}
                    </View>
                    <Text style={{ color: C.muted }}>{msg('Tüm setlerini korumak istediğin hareketleri kilitle.')}</Text>
                    {plan.exercises.map((e, i) => {
                        const selected = locked.includes(e.id);
                        const remaining = preview.items.find((row) => row.id === e.id)?.targetSets ?? 0;
                        return (
                            <Pressable
                                key={e.id}
                                accessibilityRole="checkbox"
                                accessibilityState={{ checked: selected }}
                                style={{ minHeight: 48, justifyContent: 'center' }}
                                onPress={() =>
                                    setLocked((prev) =>
                                        selected ? prev.filter((id) => id !== e.id) : [...prev, e.id],
                                    )
                                }
                            >
                                <Text style={{ color: selected ? C.brand : C.ink }}>
                                    {selected ? msg('✓ Kilitli ·') + ' ' : ''}
                                    {names[i]}
                                </Text>
                                <Text style={{ color: C.muted }}>
                                    {e.targetSets} → {remaining} {msg('set')}
                                </Text>
                            </Pressable>
                        );
                    })}
                    <Text accessibilityLiveRegion="polite" style={{ color: C.ink }}>
                        {preview.fits
                            ? msg('Yaklaşık $0 dk · $1 set çıkarıldı.', preview.after, preview.removed)
                            : msg('Kalan hareketler bu süreye sığmıyor. Süreyi uzatabilir veya bir kilidi kaldırabilirsin.')}
                    </Text>
                    <Text style={{ color: C.muted }}>
                        {msg('Tahmin, hareket başına 1 dk hazırlık, hedef süre veya tekrar başına 4 sn ve set arası planlı dinlenmeyi içerir. Belirtilmediyse 90 sn dinlenme varsayılır. Asıl planın korunur.')}
                    </Text>
                    <Pressable
                        accessibilityRole="button"
                        accessibilityState={{ disabled: !preview.fits }}
                        disabled={!preview.fits}
                        style={{
                            opacity: preview.fits ? 1 : 0.55,
                            backgroundColor: C.brand,
                            minHeight: 50,
                            alignItems: 'center',
                            justifyContent: 'center',
                            borderRadius: 15,
                        }}
                        onPress={start}
                    >
                        <Text style={{ color: C.canvas, fontFamily: 'Outfit_600SemiBold' }}>
                            {msg('Bu seferlik başlat')}
                        </Text>
                    </Pressable>
                </View>
            )}
        </View>
    );
}
