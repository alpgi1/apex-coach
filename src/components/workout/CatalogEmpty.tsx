import { Pressable, ScrollView, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '../../constants/theme';

import { catalogText, emptyReason } from '../../constants/catalogText';

export default function CatalogEmpty({
    filter,
    hasQuery,
    clear,
    create,
}: {
    filter: string | null;
    hasQuery: boolean;
    clear: () => void;
    create: () => void;
}) {
    const { empty } = catalogText();
    const reason = emptyReason(filter);
    return (
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 20 }}>
            <View className="items-center">
                <Ionicons name="barbell-outline" size={36} color={Colors.muted} />
                <Text className="text-ink text-base font-outfit-semibold mt-2 text-center">{empty.title}</Text>
                <Text className="text-muted text-sm mt-1 mb-3 text-center">
                    {hasQuery ? empty.search : empty[reason]}
                </Text>
                <Pressable accessibilityRole="button" onPress={clear} className="justify-center min-h-12">
                    <Text className="font-outfit-semibold text-brand">{empty.clear}</Text>
                </Pressable>
                {reason !== 'archive' && (
                    <Pressable
                        accessibilityRole="button"
                        onPress={create}
                        className="bg-tint rounded-full justify-center min-h-12 px-5"
                    >
                        <Text className="text-brand font-outfit-semibold">{empty.create}</Text>
                    </Pressable>
                )}
            </View>
        </ScrollView>
    );
}
