import { Colors } from '../../src/constants/theme';
import { Stack } from 'expo-router';

export default function FeaturedPlanLayout() {
    return (
        <Stack
            screenOptions={{
                headerShown: false,
                contentStyle: { backgroundColor: Colors.canvas },
            }}
        />
    );
}
