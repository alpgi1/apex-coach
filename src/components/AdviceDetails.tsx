import { msg, locale } from '../i18n/language';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View, Text, Pressable } from 'react-native';
import { Colors as C } from '../constants/theme';
import type { recentAdvice } from '../utils/progressionLogic';

export function AdviceDetails({ suggestion }: { suggestion: NonNullable<ReturnType<typeof recentAdvice>> }) {
    const [open, setOpen] = useState(false);
    const [alternative, setAlternative] = useState(false);
    const router = useRouter();
    return (
        <View>
            <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded: open }}
                onPress={() => setOpen(!open)}
                style={{ minHeight: 48, justifyContent: 'center' }}
            >
                <Text style={{ color: C.brand }}>{open ? msg('Ayrıntıyı gizle') : msg('Bu öneri nasıl oluştu?')}</Text>
            </Pressable>
            {open && (
                <View style={{ gap: 6, padding: 12, backgroundColor: C.soft, borderRadius: 14 }}>
                    <Text style={{ color: C.ink }}>
                        {msg('Kural')} {suggestion.ruleVersion} {msg('· En fazla 3 benzer seans · İlk set ve toplam çalışma seti')}
                    </Text>
                    {suggestion.sources.map((s) => (
                        <Pressable
                            key={s.setId}
                            accessibilityRole="link"
                            style={{ minHeight: 48, justifyContent: 'center' }}
                            onPress={() =>
                                router.push({
                                    pathname: '/workout/[sessionId]',
                                    params: { sessionId: s.sessionId, setId: s.setId },
                                })
                            }
                        >
                            <Text style={{ color: C.brand }}>
                                {new Date(s.date).toLocaleDateString(locale())} · {s.summary} · {s.workSets} {msg('set ↗')}
                            </Text>
                        </Pressable>
                    ))}
                    <Pressable
                        accessibilityRole="button"
                        accessibilityState={{ selected: alternative }}
                        onPress={() => setAlternative(!alternative)}
                        style={{ minHeight: 48, justifyContent: 'center' }}
                    >
                        <Text style={{ color: C.ink }}>
                            {alternative
                                ? msg('Simülasyonu kapat')
                                : 'RPE hedefi ' + suggestion.alternate + ' ' + msg('olsaydı?')}
                        </Text>
                    </Pressable>
                    {alternative && (
                        <Text style={{ color: C.muted }} accessibilityLiveRegion="polite">
                            {suggestion.simulation}
                            {'\n'}{msg('Bu deneme hedefini veya geçmişini değiştirmez.')}
                        </Text>
                    )}
                </View>
            )}
        </View>
    );
}
