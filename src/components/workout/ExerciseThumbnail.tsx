import { msg, getLanguage } from '../../i18n/language';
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
    get CHEST() { return msg('Göğüs'); },
    get BACK() { return msg('Sırt'); },
    get LEGS() { return msg('Bacak'); },
    get SHOULDERS() { return msg('Omuz'); },
    get ARMS() { return msg('Kol'); },
    get CORE() { return msg('Merkez'); },
    get FULL_BODY() { return msg('Tüm vücut'); },
    get DUMBBELL() { return msg('Dambıl'); },
    get BARBELL() { return msg('Bar'); },
    get BODYWEIGHT() { return msg('Vücut ağırlığı'); },
    get MACHINE() { return msg('Makine'); },
    get CABLE() { return msg('Kablo'); },
    get SMITH_MACHINE() { return msg('Smith makinesi'); },
    get KETTLEBELL() { return msg('Kettlebell'); },
    get OTHER() { return msg('Diğer'); },
};

export function subtitle(ex: ExerciseMetadata) {
    return ex.isCustom ? msg('Kişisel ·') + ' ' + ex.id.slice(-6) : getLanguage() === 'tr' ? guideFor(ex)?.title : undefined;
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
