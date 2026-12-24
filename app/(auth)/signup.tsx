import { msg } from '../../src/i18n/language';
import LanguagePicker from '../../src/components/LanguagePicker';
import { useLanguage } from '../../src/i18n/useLanguage';
import { Colors } from '../../src/constants/theme';
import { Link } from 'expo-router';
import { useState } from 'react';
import {
    Alert,
    KeyboardAvoidingView,
    Platform,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AnimatedBackground from '../../src/components/layout/AnimatedBackground';
import { useAuthStore } from '../../src/store/authStore';

export default function SignupScreen() {
    useLanguage();
    const { signUp, isLoading } = useAuthStore();
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [passwordConfirm, setPasswordConfirm] = useState('');

    const handleSignup = async () => {
        if (!email.trim() || !password) {
            Alert.alert(msg('Kontrol et'), msg('E-posta ve parola gerekli.'));
            return;
        }
        if (password !== passwordConfirm) {
            Alert.alert(msg('Kontrol et'), msg('Parolalar eşleşmiyor.'));
            return;
        }
        if (password.length < 6) {
            Alert.alert(msg('Kontrol et'), msg('Parola en az 6 karakter olmalı.'));
            return;
        }
        try {
            if (!(await signUp(email.trim(), password)))
                Alert.alert(
                    msg('E-postanı kontrol et'),
                    msg('Doğrulama bağlantısını açtıktan sonra giriş yapabilirsin.'),
                );
        } catch {
            Alert.alert(msg('Hesap oluşturulamadı'), msg('E-postanı, parolanı ve bağlantını kontrol et.'));
        }
    };

    return (
        <View style={styles.root}>
            <AnimatedBackground />
            <SafeAreaView style={{ flex: 1 }}>
                <KeyboardAvoidingView
                    style={{ flex: 1 }}
                    behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                >
                    <ScrollView
                        contentContainerStyle={styles.scroll}
                        keyboardShouldPersistTaps="handled"
                        showsVerticalScrollIndicator={false}
                    >
                        {/* Header */}
                        <View style={styles.header}>
                            <Text style={styles.logo}>APEX</Text>
                            <Text style={styles.tagline}>{msg('Antrenmanlarını takip et')}</Text>
                        </View>

                        {/* Card */}
                        <View style={styles.card}>
                            <LanguagePicker />
                            <Text style={styles.cardTitle}>{msg('Kayıt ol')}</Text>

                            <Text style={styles.label}>{msg('E-posta')}</Text>
                            <TextInput
                                value={email}
                                onChangeText={setEmail}
                                placeholder="you@example.com"
                                placeholderTextColor={Colors.muted}
                                keyboardType="email-address"
                                autoCapitalize="none"
                                autoCorrect={false}
                                style={styles.input}
                            />

                            <Text style={styles.label}>{msg('Parola')}</Text>
                            <TextInput
                                value={password}
                                onChangeText={setPassword}
                                placeholder="••••••••"
                                placeholderTextColor={Colors.muted}
                                secureTextEntry
                                style={styles.input}
                            />

                            <Text style={styles.label}>{msg('Parolayı doğrula')}</Text>
                            <TextInput
                                value={passwordConfirm}
                                onChangeText={setPasswordConfirm}
                                placeholder="••••••••"
                                placeholderTextColor={Colors.muted}
                                secureTextEntry
                                style={[styles.input, { marginBottom: 28 }]}
                            />

                            <TouchableOpacity
                                onPress={handleSignup}
                                disabled={isLoading}
                                activeOpacity={0.75}
                                style={[styles.button, isLoading && styles.buttonDisabled]}
                            >
                                <Text style={styles.buttonText}>
                                    {isLoading ? msg('Hesap oluşturuluyor…') : msg('Hesap oluştur')}
                                </Text>
                            </TouchableOpacity>

                            <View style={styles.footer}>
                                <Text style={styles.footerText}>{msg('Hesabın var mı?')} </Text>
                                <Link href={'/(auth)/login' as any} asChild>
                                    <Pressable>
                                        <Text style={styles.footerLink}>{msg('Giriş yap')}</Text>
                                    </Pressable>
                                </Link>
                            </View>
                        </View>
                    </ScrollView>
                </KeyboardAvoidingView>
            </SafeAreaView>
        </View>
    );
}

const styles = StyleSheet.create({
    root: {
        flex: 1,
        backgroundColor: Colors.canvas,
    },
    scroll: {
        flexGrow: 1,
        justifyContent: 'center',
        paddingHorizontal: 20,
        paddingVertical: 40,
    },
    header: {
        alignItems: 'center',
        marginBottom: 40,
    },
    logo: {
        fontFamily: 'Outfit_700Bold',
        fontSize: 48,
        color: Colors.brand,
        letterSpacing: 4,
    },
    tagline: {
        fontFamily: 'Outfit_400Regular',
        fontSize: 14,
        color: Colors.muted,
        marginTop: 6,
    },
    card: {
        backgroundColor: Colors.surface,
        borderWidth: 1,
        borderColor: Colors.line,
        borderRadius: 20,
        paddingHorizontal: 20,
        paddingVertical: 28,
    },
    cardTitle: {
        fontFamily: 'Outfit_600SemiBold',
        fontSize: 20,
        color: Colors.ink,
        marginBottom: 24,
    },
    label: {
        fontFamily: 'Outfit_500Medium',
        fontSize: 13,
        color: Colors.muted,
        marginBottom: 8,
        textTransform: 'uppercase',
        letterSpacing: 0.8,
    },
    input: {
        backgroundColor: Colors.surface,
        borderWidth: 1,
        borderColor: Colors.line,
        borderRadius: 12,
        paddingHorizontal: 16,
        paddingVertical: 14,
        color: Colors.ink,
        fontFamily: 'Outfit_400Regular',
        fontSize: 15,
        marginBottom: 20,
    },
    button: {
        backgroundColor: Colors.brand,
        borderRadius: 14,
        paddingVertical: 18,
        alignItems: 'center',
        marginBottom: 20,
    },
    buttonDisabled: {
        backgroundColor: '#7D8AE4',
    },
    buttonText: {
        fontFamily: 'Outfit_700Bold',
        color: 'white',
        fontSize: 16,
        letterSpacing: 0.5,
    },
    footer: {
        flexDirection: 'row',
        justifyContent: 'center',
    },
    footerText: {
        fontFamily: 'Outfit_400Regular',
        color: Colors.muted,
        fontSize: 14,
    },
    footerLink: {
        fontFamily: 'Outfit_600SemiBold',
        color: Colors.brand,
        fontSize: 14,
    },
});
