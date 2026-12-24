import { msg, decimalSeparator } from '../../i18n/language';
import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Colors as C } from '../../constants/theme';
import { getRpeHexColor, getRpeLabel } from '../../utils/formatters';

const options = [1, 2, 3, 4, 5, 5.5, 6, 6.5, 7, 7.5, 8, 8.5, 9, 9.5, 10];
const format = (n: number) => String(n).replace('.', decimalSeparator());

interface RPESelectorProps {
    value: number | undefined;
    onChange: (rpe: number) => void;
    disabled?: boolean;
    setNumber?: number;
    onClear?: () => void;
}

export default function RPESelector({ value, onChange, disabled, setNumber, onClear }: RPESelectorProps) {
    const [preview, setPreview] = useState<number | null>(null);
    const close = () => setPreview(null);
    const display = value != null ? format(value) : '—';
    return (
        <>
            <Pressable
                accessibilityRole="button"
                accessibilityLabel={setNumber ? msg('$0. set zorluk seç', setNumber) : msg('Zorluk seç')}
                accessibilityValue={{ text: value != null ? 'RPE ' + display : msg('Seçilmedi') }}
                disabled={disabled}
                style={[styles.button, { backgroundColor: C.surface, marginHorizontal: 3 }]}
                onPress={() => setPreview(value ?? 8)}
            >
                <Text
                    style={{
                        fontWeight: '600',
                        fontSize: 14,
                        color: value == null ? C.muted : getRpeHexColor(value),
                    }}
                >
                    {display}
                </Text>
            </Pressable>
            {preview !== null && (
                <Modal transparent visible animationType="fade" onRequestClose={close}>
                    <View style={styles.overlay}>
                        <Pressable
                            accessibilityLabel={msg('Zorluk seçimini kapat')}
                            accessibilityRole="button"
                            onPress={close}
                            style={StyleSheet.absoluteFill}
                        />
                        <ScrollView
                            style={styles.sheet}
                            contentContainerStyle={{ gap: 12, padding: 20, paddingBottom: 32 }}
                        >
                            <Text accessibilityRole="header" style={styles.heading}>
                                {msg('Zorluk derecesi')}
                            </Text>
                            <Text style={styles.copy}>
                                {msg('Bu set sana ne kadar zor geldi? 1 çok kolay, 10 en yüksek efor.')}
                            </Text>
                            <View style={styles.grid}>
                                {options.map((n) => (
                                    <Pressable
                                        key={n}
                                        accessibilityLabel={'RPE ' + format(n)}
                                        accessibilityRole="radio"
                                        accessibilityState={{ checked: preview === n }}
                                        style={[styles.option, styles.button, preview === n && styles.chosen]}
                                        onPress={() => setPreview(n)}
                                    >
                                        <Text style={[styles.link, preview === n && styles.white]}>
                                            {format(n)}
                                        </Text>
                                    </Pressable>
                                ))}
                            </View>
                            <Text
                                accessibilityLiveRegion="polite"
                                style={[styles.copy, { textAlign: 'center' }]}
                            >
                                RPE {format(preview)} · {getRpeLabel(preview)}
                            </Text>
                            <Pressable
                                accessibilityRole="button"
                                style={[styles.button, styles.chosen]}
                                onPress={() => {
                                    onChange(preview);
                                    close();
                                }}
                            >
                                <Text style={[styles.link, styles.white]}>RPE {format(preview)} {msg('seç')}</Text>
                            </Pressable>
                            <View style={styles.grid}>
                                {value != null && onClear && (
                                    <Pressable
                                        accessibilityRole="button"
                                        style={[styles.button, styles.option]}
                                        onPress={() => {
                                            onClear();
                                            close();
                                        }}
                                    >
                                        <Text style={styles.link}>{msg('Temizle')}</Text>
                                    </Pressable>
                                )}
                                <Pressable
                                    accessibilityRole="button"
                                    style={[styles.button, styles.option]}
                                    onPress={close}
                                >
                                    <Text style={styles.link}>{msg('Vazgeç')}</Text>
                                </Pressable>
                            </View>
                        </ScrollView>
                    </View>
                </Modal>
            )}
        </>
    );
}

const styles = StyleSheet.create({
    overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.48)', justifyContent: 'flex-end' },
    sheet: {
        backgroundColor: C.surface,
        borderTopLeftRadius: 25,
        borderTopRightRadius: 25,
        flexGrow: 0,
        maxHeight: '90%',
    },
    grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    button: {
        justifyContent: 'center',
        alignItems: 'center',
        minHeight: 48,
        borderRadius: 12,
        paddingVertical: 6,
    },
    option: { backgroundColor: C.tint, flexGrow: 1, minWidth: 48, flexBasis: '17%', paddingHorizontal: 5 },
    chosen: { backgroundColor: C.brand },
    heading: { color: C.ink, fontSize: 21, fontFamily: 'Outfit_700Bold' },
    copy: { color: C.ink, fontSize: 15, fontFamily: 'Outfit_400Regular' },
    link: { fontSize: 15, fontFamily: 'Outfit_600SemiBold', color: C.brand },
    white: { color: C.surface },
});
