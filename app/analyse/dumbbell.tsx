import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors as C } from '../../src/constants/theme';
import { useUserStore } from '../../src/store/userStore';
import {
    loadPairPreview,
    storePairPreview,
    type PairSnapshot,
} from '../../src/services/storage/dumbbellPreviewStorage';
import {
    dayInput,
    filterDates,
    commitPreview,
    previewTotals,
    type LegacyPair,
} from '../../src/utils/dumbbellPreview';
import { displayLoad } from '../../src/utils/setEntry';

export default function DumbbellScreen() {
    const router = useRouter();
    const [data, setData] = useState<PairSnapshot | null>(null);
    const [retry, setRetry] = useState(0);
    const [failed, setFailed] = useState(false);
    useFocusEffect(
        useCallback(() => {
            let live = true;
            setFailed(false);
            setData(null);
            loadPairPreview()
                .then((result) => {
                    if (live) setData(result);
                })
                .catch(() => {
                    if (live) setFailed(true);
                });
            return () => {
                live = false;
            };
        }, [retry]),
    );
    return (
        <SafeAreaView style={{ flex: 1, backgroundColor: C.canvas }}>
            <View style={[styles.row, { paddingHorizontal: 16, paddingVertical: 10 }]}>
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Geri dön"
                    onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)/analyse'))}
                    style={[styles.secondary, { borderRadius: 24, width: 48 }]}
                >
                    <Ionicons name="chevron-back" size={22} color={C.ink} />
                </Pressable>
                <Text accessibilityRole="header" style={[styles.heading, { flex: 1 }]}>
                    Dambıl kayıtları
                </Text>
            </View>
            {failed ? (
                <View style={styles.card}>
                    <Text accessibilityRole="alert" style={styles.copy}>
                        Kayıtlar açılamadı. Seçimlerin değiştirilmedi.
                    </Text>
                    <Pressable
                        accessibilityRole="button"
                        style={styles.secondary}
                        onPress={() => setRetry((n) => n + 1)}
                    >
                        <Text style={styles.link}>Tekrar dene</Text>
                    </Pressable>
                </View>
            ) : !data ? (
                <ActivityIndicator color={C.brand} />
            ) : !data.rows.length ? (
                <View style={styles.card}>
                    <Ionicons name="checkmark-circle-outline" color={C.positive} size={30} />
                    <Text style={styles.heading}>İncelenecek set yok</Text>
                    <Text style={styles.copy}>
                        Burada yalnızca el başına mı yoksa toplam mı olduğu belirtilmemiş eski çift dambıl
                        setleri görünür. Yeni ölçümler, tek dambıl hareketleri ve ısınmalar bu listeye girmez.
                    </Text>
                </View>
            ) : (
                <Preview initial={data} reload={() => setRetry((n) => n + 1)} />
            )}
        </SafeAreaView>
    );
}

function Preview({ initial, reload }: { initial: PairSnapshot; reload: () => void }) {
    const unit = useUserStore((s) => s.weightUnit);
    const load = (kg: number) => displayLoad(kg, unit) + (unit === 'KG' ? ' kg' : ' lb');
    const [data, setData] = useState(initial);
    const [draft, setDraft] = useState(() => new Set(initial.saved.selected));
    const [status, setStatus] = useState('');
    const [failed, setFailed] = useState(false);
    const [from, setFrom] = useState(() => dayInput(new Date(initial.rows[initial.rows.length - 1].startTime)));
    const [to, setTo] = useState(() => dayInput(new Date(initial.rows[0].startTime)));
    const shown = useMemo(() => filterDates(data.rows, from, to), [data.rows, from, to]);
    const saved = useMemo(() => new Set(data.saved.selected), [data.saved]);
    const changes = (shown ?? []).filter((row) => draft.has(row.id) !== saved.has(row.id)).length;
    const totals = previewTotals(shown ?? [], draft);
    const toggle = (id: string) => {
        setStatus('');
        setDraft((prior) => {
            const copy = new Set(prior);
            if (!copy.delete(id)) copy.add(id);
            return copy;
        });
    };
    const save = (undo: boolean) => {
        if (!shown || failed) return;
        const next = undo
            ? { selected: data.saved.previous ?? [] }
            : commitPreview(data.rows, data.saved, shown, draft);
        try {
            const updated = storePairPreview(data, next);
            setData(updated);
            setDraft(new Set(next.selected));
            setStatus(undo ? 'Son seçim geri alındı.' : 'Seçimin bu cihazdaki önizlemeye kaydedildi.');
        } catch {
            setFailed(true);
            setStatus('Seçimin kaydedilemedi. Kayıtları yenileyip tekrar dene.');
        }
    };
    const input = (label: string, value: string, change: (text: string) => void) => (
        <View style={{ flex: 1, minWidth: 119, gap: 4 }}>
            <Text style={styles.copy}>{label}</Text>
            <TextInput
                accessibilityLabel={label + ' tarihi'}
                accessibilityHint="Gün, ay ve dört basamaklı yıl"
                editable={!changes && !failed}
                maxLength={10}
                value={value}
                placeholder="GG.AA.YYYY"
                placeholderTextColor={C.muted}
                style={styles.input}
                onChangeText={(text) => {
                    setStatus('');
                    change(text);
                }}
            />
        </View>
    );
    const renderItem = ({ item }: { item: LegacyPair }) => {
        const selected = draft.has(item.id);
        const date = new Date(item.startTime);
        const stamp =
            dayInput(date) + ' · ' + date.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
        const volume = item.weightKg * item.reps;
        return (
            <Pressable
                accessibilityRole="checkbox"
                accessibilityState={{ checked: selected, disabled: failed }}
                disabled={failed}
                accessibilityLabel={
                    stamp +
                    ' ' +
                    item.sessionName +
                    ' ' +
                    item.exerciseName +
                    ' ' +
                    item.setNumber +
                    '. set ' +
                    load(item.weightKg) +
                    ' × ' +
                    item.reps +
                    ' tekrar, el başına say'
                }
                onPress={() => toggle(item.id)}
                style={[styles.card, selected && { borderColor: C.brand, backgroundColor: C.tint }]}
            >
                <View style={[styles.row, { flexWrap: 'nowrap' }]}>
                    <View style={{ flex: 1, gap: 4 }}>
                        <Text style={styles.caption}>
                            {stamp} · {item.sessionName}
                        </Text>
                        <Text style={styles.name}>{item.exerciseName}</Text>
                        <Text style={styles.copy}>
                            {item.setNumber}. set{item.setType === 'DROP' ? ' · Azalan yük' : ''} ·{' '}
                            {load(item.weightKg)} × {item.reps} tekrar
                        </Text>
                    </View>
                    <Ionicons
                        name={selected ? 'checkbox' : 'square-outline'}
                        size={25}
                        color={selected ? C.brand : C.muted}
                    />
                </View>
                <Text style={styles.link}>
                    {selected
                        ? 'El başına · ' + load(volume) + ' → ' + load(volume * 2)
                        : 'Kayıtlı hacim · ' + load(volume)}
                </Text>
            </Pressable>
        );
    };

    return (
        <FlatList
            data={shown ?? []}
            keyExtractor={(row) => row.id}
            renderItem={renderItem}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ paddingBottom: 44 }}
            ListHeaderComponent={
                <View>
                    <View style={styles.card}>
                        <Text style={styles.name}>İki dambılı nasıl kaydettin?</Text>
                        <Text style={styles.copy}>
                            Eski setlerde yalnızca tek elin ağırlığını yazdıysan o satırı seç. Önizlemede yük
                            ikiyle çarpılır. Toplam ağırlık yazdıysan seçmeden bırak.
                        </Text>
                        <Text style={styles.caption}>
                            Yalnızca bu cihazdaki önizleme değişir. Geçmişin, rekorların ve grafiklerin aynı
                            kalır.
                        </Text>
                        <View style={styles.row}>
                            {input('Başlangıç', from, setFrom)}
                            {input('Bitiş', to, setTo)}
                        </View>
                        {!shown && (
                            <Text accessibilityRole="alert" style={styles.alert}>
                                Tarihleri GG.AA.YYYY biçiminde gir. Bitiş başlangıçtan önce olamaz.
                            </Text>
                        )}
                        {changes > 0 ? (
                            <Text style={styles.caption}>
                                Tarihleri değiştirmek için önce seçimleri kaydet veya iptal et.
                            </Text>
                        ) : (
                            <View style={styles.row}>
                                <Pressable
                                    accessibilityRole="button"
                                    style={styles.secondary}
                                    onPress={() => {
                                        setFrom(dayInput(new Date(data.rows[data.rows.length - 1].startTime)));
                                        setTo(dayInput(new Date(data.rows[0].startTime)));
                                        setStatus('');
                                    }}
                                >
                                    <Text style={styles.link}>Tümü</Text>
                                </Pressable>
                                <Pressable
                                    accessibilityRole="button"
                                    style={styles.secondary}
                                    onPress={() => {
                                        const day = new Date();
                                        setTo(dayInput(day));
                                        day.setDate(day.getDate() - 29);
                                        setFrom(dayInput(day));
                                        setStatus('');
                                    }}
                                >
                                    <Text style={styles.link}>Son 30 gün</Text>
                                </Pressable>
                            </View>
                        )}
                    </View>
                    {shown && (
                        <View style={styles.card}>
                            <Text style={styles.caption}>
                                {shown.length} set · {totals.count} el başına
                            </Text>
                            <Text accessibilityLiveRegion="polite" style={styles.heading}>
                                {load(totals.before)} → {load(totals.after)}
                            </Text>
                            <Text style={styles.copy}>Listelenen setlerin kayıtlı hacmi ve önizlemesi</Text>
                            {status !== '' && (
                                <Text
                                    accessibilityRole={failed ? 'alert' : 'text'}
                                    accessibilityLiveRegion="polite"
                                    style={failed ? styles.alert : styles.link}
                                >
                                    {status}
                                </Text>
                            )}
                            {failed ? (
                                <Pressable accessibilityRole="button" onPress={reload} style={styles.secondary}>
                                    <Text style={styles.link}>Kayıtları yenile</Text>
                                </Pressable>
                            ) : changes > 0 ? (
                                <View style={styles.row}>
                                    <Pressable
                                        accessibilityRole="button"
                                        style={styles.primary}
                                        onPress={() => save(false)}
                                    >
                                        <Text style={styles.white}>{changes} değişikliği kaydet</Text>
                                    </Pressable>
                                    <Pressable
                                        accessibilityRole="button"
                                        style={styles.secondary}
                                        onPress={() => {
                                            setDraft(new Set(saved));
                                            setStatus('');
                                        }}
                                    >
                                        <Text style={styles.link}>İptal</Text>
                                    </Pressable>
                                </View>
                            ) : (
                                data.saved.previous && (
                                    <Pressable
                                        accessibilityRole="button"
                                        onPress={() => save(true)}
                                        style={styles.secondary}
                                    >
                                        <Text style={styles.link}>Son kaydı geri al · tüm tarihler</Text>
                                    </Pressable>
                                )
                            )}
                        </View>
                    )}
                </View>
            }
            ListEmptyComponent={
                shown ? (
                    <Text style={[styles.copy, { marginHorizontal: 16 }]}>Bu aralıkta uygun bir set yok.</Text>
                ) : null
            }
        />
    );
}

const styles = StyleSheet.create({
    card: {
        backgroundColor: C.surface,
        borderRadius: 21,
        borderWidth: 1,
        borderColor: C.line,
        padding: 16,
        marginHorizontal: 16,
        marginBottom: 12,
        gap: 10,
    },
    row: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 10 },
    heading: { fontFamily: 'Outfit_700Bold', fontSize: 22, color: C.ink, letterSpacing: -0.5 },
    name: { fontFamily: 'Outfit_600SemiBold', fontSize: 17, color: C.ink },
    caption: { fontFamily: 'Outfit_500Medium', fontSize: 13, color: C.muted },
    copy: { fontFamily: 'Outfit_400Regular', fontSize: 15, color: C.ink },
    link: { fontFamily: 'Outfit_600SemiBold', fontSize: 15, color: C.brand },
    white: { fontFamily: 'Outfit_600SemiBold', fontSize: 15, color: C.surface },
    alert: { fontSize: 14, color: C.negative },
    primary: {
        minHeight: 48,
        borderRadius: 16,
        backgroundColor: C.brand,
        alignItems: 'center',
        justifyContent: 'center',
        padding: 12,
        flexGrow: 1,
    },
    secondary: {
        minHeight: 48,
        borderRadius: 16,
        backgroundColor: C.soft,
        alignItems: 'center',
        justifyContent: 'center',
        padding: 12,
    },
    input: {
        minHeight: 48,
        borderRadius: 14,
        borderWidth: 1,
        borderColor: C.line,
        fontSize: 16,
        color: C.ink,
        paddingHorizontal: 10,
    },
});
