import { msg } from '../../src/i18n/language';
import { useLanguage } from '../../src/i18n/useLanguage';
import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import { useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Colors } from '../../src/constants/theme';

export default function TabLayout() {
    useLanguage();
    const tabs = [
        ['index', msg('Bugün'), 'home-outline'],
        ['workout', msg('Antrenman'), 'barbell-outline'],
        ['coach', msg('Koç'), 'sparkles-outline'],
        ['analyse', msg('Gelişim'), 'stats-chart-outline'],
        ['profile', msg('Profil'), 'person-outline'],
    ] as const;
    const { width, fontScale } = useWindowDimensions();
    const large = fontScale > 1.2;
    const { bottom } = useSafeAreaInsets();
    return (
        <Tabs
            screenOptions={{
                headerShown: false,
                sceneStyle: { backgroundColor: Colors.canvas },
                tabBarStyle: {
                    backgroundColor: Colors.surface,
                    borderTopColor: Colors.line,
                    elevation: 0,
                    height: 61 + bottom + Math.ceil(18 * Math.max(0, fontScale - 1)),
                    paddingTop: 3,
                    paddingBottom: bottom + 5,
                },
                tabBarActiveTintColor: Colors.brand,
                tabBarInactiveTintColor: Colors.muted,
                tabBarLabelStyle: { fontSize: large && width < 360 ? 9 : 11, fontFamily: 'Outfit_600SemiBold' },
                tabBarHideOnKeyboard: true,
            }}
        >
            {tabs.map(([name, title, icon]) => (
                <Tabs.Screen
                    key={name}
                    name={name}
                    options={{
                        title,
                        tabBarAccessibilityLabel: title,
                        tabBarLabel:
                            large && width < 360 && name === 'analyse'
                                ? msg('Veri')
                                : name === 'workout' && (width < 360 || large)
                                  ? msg('Çalış')
                                  : title,
                        tabBarIcon: ({ focused, color }) => (
                            <View style={{ alignItems: 'center' }}>
                                {focused && (
                                    <View
                                        style={{
                                            position: 'absolute',
                                            top: -9,
                                            height: 3,
                                            width: 32,
                                            borderRadius: 2,
                                            backgroundColor: color,
                                        }}
                                    />
                                )}
                                <Ionicons name={icon} color={color} size={22} />
                            </View>
                        ),
                    }}
                />
            ))}
        </Tabs>
    );
}
