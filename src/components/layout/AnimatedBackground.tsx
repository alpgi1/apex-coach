import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet } from 'react-native';
import { Colors } from '../../constants/theme';

export default function AnimatedBackground() {
    return (
        <LinearGradient
            pointerEvents="none"
            colors={['#EDF0FF', Colors.canvas, Colors.canvas]}
            locations={[0, 0.36, 1]}
            style={StyleSheet.absoluteFill}
        />
    );
}
