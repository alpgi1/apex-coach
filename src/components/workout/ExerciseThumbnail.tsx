import { kindOf } from '../../utils/setEntry';
import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { guideFor } from '../../services/storage/instructionsMigration';
import { Image, View } from 'react-native';
import { exerciseCover } from '../../constants/photos';
import { Colors } from '../../constants/theme';
import type { ExerciseMetadata } from '../../types/exercise.types';

export const exerciseLabel = (key: string) => labels[key] ?? key.replace(/_/g, ' ');

const labels: Record<string, string> = {
    CHEST: 'Göğüs',
    BACK: 'Sırt',
    LEGS: 'Bacak',
    SHOULDERS: 'Omuz',
    ARMS: 'Kol',
    CORE: 'Merkez',
    FULL_BODY: 'Tüm vücut',
    DUMBBELL: 'Dambıl',
    BARBELL: 'Bar',
    BODYWEIGHT: 'Vücut ağırlığı',
    MACHINE: 'Makine',
    CABLE: 'Kablo',
    SMITH_MACHINE: 'Smith makinesi',
    KETTLEBELL: 'Kettlebell',
    OTHER: 'Diğer',
};

export function subtitle(ex: ExerciseMetadata) {
    return ex.isCustom ? 'Kişisel · ' + ex.id.slice(-6) : guideFor(ex)?.title;
}
const hasPhoto = new Set([
    'Dumbbell Shoulder Press',
    'One Arm Dumbbell Row',
    'Barbell Bench Press',
    'Barbell Squat',
    'Cable Fly',
    'Cable Crossover',
    'Side Plank',
]);
export default function ExerciseThumbnail({
    exercise,
    large = false,
    hidden = false,
}: {
    exercise: ExerciseMetadata;
    large?: boolean;
    hidden?: boolean;
}) {
    const [failed, setFailed] = useState<string>();
    const kind = kindOf(exercise);
    const photo = !hidden && guideFor(exercise) && hasPhoto.has(exercise.name);
    if (photo && failed !== exercise.id)
        return (
            <Image
                accessible
                accessibilityLabel={exercise.name}
                source={exerciseCover(exercise.name)}
                onError={() => setFailed(exercise.id)}
                style={{
                    width: large ? '100%' : 54,
                    height: large ? 230 : 54,
                    borderRadius: large ? 24 : 14,
                    backgroundColor: Colors.soft,
                }}
            />
        );
    const icon =
        kind === 'cardio'
            ? exercise.name === 'Cycling'
                ? 'bicycle-outline'
                : 'pulse-outline'
            : kind === 'timed'
              ? 'timer-outline'
              : kind === 'body'
                ? 'body-outline'
                : kind === 'carry'
                  ? 'walk-outline'
                  : 'barbell-outline';
    return (
        <View
            style={{
                width: large ? '100%' : 54,
                height: large ? 116 : 54,
                backgroundColor: Colors.tint,
                borderRadius: large ? 24 : 14,
                alignItems: 'center',
                justifyContent: 'center',
            }}
        >
            <Ionicons name={icon} size={large ? 50 : 26} color={Colors.brand} />
        </View>
    );
}
