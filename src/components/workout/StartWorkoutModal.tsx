import { countLabel, msg } from '../../i18n/language';
import { Colors } from '../../constants/theme';
import { useEffect, useState } from 'react';
import {
    KeyboardAvoidingView,
    Modal,
    Platform,
    Pressable,
    ScrollView,
    Text,
    TextInput,
    View,
} from 'react-native';

import { getAllTemplates } from '../../services/storage/templateStorage';
import { WorkoutTemplate } from '../../types/workout.types';

interface Props {
    isVisible: boolean;
    onClose: () => void;
    onStart: (name: string, template?: WorkoutTemplate) => void;
}

export default function StartWorkoutModal({ isVisible, onClose, onStart }: Props) {
    const QUICK_PICKS = [msg('İtiş'), msg('Çekiş'), msg('Bacak'), msg('Üst vücut'), msg('Tüm vücut'), msg('Kardiyo')];
    const [inputValue, setInputValue] = useState<string>('');
    const [selectedPill, setSelectedPill] = useState<string | null>(null);
    const [selectedTemplate, setSelectedTemplate] = useState<WorkoutTemplate | null>(null);
    const [isFocused, setIsFocused] = useState<boolean>(false);
    const [templates, setTemplates] = useState<WorkoutTemplate[]>([]);

    useEffect(() => {
        if (!isVisible) return;
        let live = true;
        setTemplates([]);
        getAllTemplates()
            .then((values) => {
                if (live) setTemplates(values);
            })
            .catch(() => {});
        return () => {
            live = false;
        };
    }, [isVisible]);

    const handleClose = () => {
        setInputValue('');
        setSelectedPill(null);
        setSelectedTemplate(null);
        setIsFocused(false);
        onClose();
    };

    const handleStart = () => {
        const name = inputValue.trim();
        if (!name) return;
        onStart(name, selectedTemplate ?? undefined);
        setInputValue('');
        setSelectedPill(null);
        setSelectedTemplate(null);
        setIsFocused(false);
        onClose();
    };

    const handlePillPress = (name: string) => {
        setInputValue(name);
        setSelectedPill(name);
        setSelectedTemplate(null);
    };

    const handleTextChange = (text: string) => {
        setInputValue(text);
        setSelectedPill(null);
    };

    const handleTemplatePress = (template: WorkoutTemplate) => {
        setInputValue(template.name);
        setSelectedTemplate(template);
        setSelectedPill(null);
    };

    const canStart = inputValue.trim().length > 0;

    return (
        <Modal
            animationType="slide"
            transparent
            visible={isVisible}
            onRequestClose={handleClose}
            statusBarTranslucent
        >
            <View className="flex-1 justify-end">
                {/* Backdrop */}
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={msg('Kapat')}
                    className="absolute inset-0 bg-black/50"
                    onPress={handleClose}
                />

                {/* Sheet */}
                <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
                    <View className="bg-surface rounded-t-3xl pb-10">
                        {/* Handle bar */}
                        <View className="items-center pt-3 pb-2">
                            <View className="w-10 h-1 rounded-full bg-line" />
                        </View>

                        <ScrollView keyboardShouldPersistTaps="handled" className="px-5 pt-2">
                            {/* Header */}
                            <Text className="text-ink text-xl font-outfit-bold mb-1">{msg('Yeni antrenman')}</Text>
                            <Text className="text-muted text-sm mb-5">{msg('Bir ad yaz veya aşağıdan seç.')}</Text>

                            {/* Text input */}
                            <TextInput
                                maxLength={100}
                                accessibilityLabel={msg('Antrenman adı')}
                                value={inputValue}
                                onChangeText={handleTextChange}
                                onFocus={() => setIsFocused(true)}
                                onBlur={() => setIsFocused(false)}
                                placeholder={msg('Antrenman adı')}
                                placeholderTextColor={Colors.muted}
                                autoFocus
                                returnKeyType="done"
                                onSubmitEditing={handleStart}
                                className={`bg-soft rounded-xl px-4 py-3.5 text-ink text-base mb-5 ${
                                    isFocused ? 'border border-brand' : 'border border-transparent'
                                }`}
                            />

                            {/* Planlarım — only if any exist */}
                            {templates.length > 0 && (
                                <View className="mb-5">
                                    <Text className="text-muted text-xs font-outfit-semibold mb-3 uppercase tracking-wider">
                                        {msg('Planlarım')}
                                    </Text>
                                    <ScrollView
                                        horizontal
                                        showsHorizontalScrollIndicator={false}
                                        keyboardShouldPersistTaps="handled"
                                        contentContainerStyle={{ gap: 8 }}
                                    >
                                        {templates.map((template) => {
                                            const isSelected = selectedTemplate?.id === template.id;
                                            return (
                                                <Pressable
                                                    accessibilityRole="button"
                                                    key={template.id}
                                                    accessibilityState={{ selected: isSelected }}
                                                    style={{ minHeight: 48 }}
                                                    onPress={() => handleTemplatePress(template)}
                                                    className={`bg-soft rounded-xl px-3 py-2.5 active:opacity-80 ${
                                                        isSelected
                                                            ? 'border border-brand'
                                                            : 'border border-transparent'
                                                    }`}
                                                >
                                                    <Text className="text-ink text-sm font-outfit-bold">
                                                        {template.name}
                                                    </Text>
                                                    <Text className="text-muted text-xs mt-0.5">
                                                        {countLabel(template.exercises.length, 'hareket')}
                                                    </Text>
                                                </Pressable>
                                            );
                                        })}
                                    </ScrollView>
                                </View>
                            )}

                            {/* Quick select */}
                            <Text className="text-muted text-xs font-outfit-semibold mb-3 uppercase tracking-wider">
                                {msg('Hızlı seçim')}
                            </Text>
                            <View className="flex-row flex-wrap gap-2 mb-6">
                                {QUICK_PICKS.map((name) => {
                                    const isSelected = selectedPill === name;
                                    return (
                                        <Pressable
                                            accessibilityRole="button"
                                            key={name}
                                            accessibilityState={{ selected: isSelected }}
                                            style={{ minHeight: 48, justifyContent: 'center' }}
                                            onPress={() => handlePillPress(name)}
                                            className={`rounded-full px-3 py-1.5 active:opacity-80 ${
                                                isSelected ? 'bg-tint border border-brand' : 'bg-soft'
                                            }`}
                                        >
                                            <Text
                                                className={`text-sm font-medium ${
                                                    isSelected ? 'text-brand' : 'text-muted'
                                                }`}
                                            >
                                                {name}
                                            </Text>
                                        </Pressable>
                                    );
                                })}
                            </View>

                            {/* Bottom buttons */}
                            <View className="flex-row gap-3">
                                <Pressable
                                    accessibilityRole="button"
                                    onPress={handleClose}
                                    className="flex-1 bg-soft rounded-full min-h-[52px] items-center justify-center active:opacity-70"
                                >
                                    <Text className="text-ink text-base font-outfit-semibold">{msg('Vazgeç')}</Text>
                                </Pressable>

                                <Pressable
                                    accessibilityRole="button"
                                    onPress={handleStart}
                                    disabled={!canStart}
                                    className={`flex-1 bg-brand rounded-full min-h-[52px] items-center justify-center flex-row active:opacity-80 ${
                                        !canStart ? 'opacity-50' : ''
                                    }`}
                                >
                                    <Text className="text-white text-base font-outfit-bold mr-1">{msg('Başlat')}</Text>
                                    <Text className="text-white text-base font-outfit-bold">→</Text>
                                </Pressable>
                            </View>
                        </ScrollView>
                    </View>
                </KeyboardAvoidingView>
            </View>
        </Modal>
    );
}
