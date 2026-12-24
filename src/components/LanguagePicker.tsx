import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { Colors } from '../constants/theme';
import { msg, type Language } from '../i18n/language';
import { saveLanguage, useLanguage } from '../i18n/useLanguage';

const choices = [['tr', 'Türkçe'], ['en', 'English']] as const;

export default function LanguagePicker() {
    const language = useLanguage();
    const [saving, setSaving] = useState(false);

    async function select(next: Language) {
        if (saving || language === next) return;
        setSaving(true);
        try {
            await saveLanguage(next);
        } catch {
            Alert.alert(msg('Dil seçimi kaydedilemedi.'), msg('Tekrar dene.'));
        } finally {
            setSaving(false);
        }
    }

    return (
        <View style={styles.row}>
            <Text style={styles.label}>{msg('Dil')}</Text>
            <View accessibilityRole="radiogroup" accessibilityLabel={msg('Dil')} style={styles.options}>
                {choices.map(([code, label]) => {
                    const checked = language === code;
                    return (
                        <Pressable
                            key={code}
                            accessibilityRole="radio"
                            accessibilityLanguage={code === 'tr' ? 'tr-TR' : 'en-US'}
                            accessibilityState={{ checked, disabled: saving }}
                            disabled={saving}
                            onPress={() => select(code)}
                            style={[styles.option, checked && styles.selected]}
                        >
                            <Text style={[styles.label, checked && styles.active]}>{label}</Text>
                        </Pressable>
                    );
                })}
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, paddingVertical: 10 },
    options: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
    option: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 13, backgroundColor: Colors.soft, borderRadius: 22 },
    selected: { backgroundColor: Colors.brand },
    label: { color: Colors.ink, fontSize: 15, fontFamily: 'Outfit_600SemiBold' },
    active: { color: Colors.surface },
});
