import { msg } from '../../i18n/language';
import { Ionicons } from '@expo/vector-icons';
import { Image, Pressable, Text, View } from 'react-native';
import { exerciseCover } from '../../constants/photos';
import { Colors } from '../../constants/theme';
import { ExerciseLog } from '../../types/workout.types';

interface Props {
    log: ExerciseLog;
    exerciseName: string;
    onExpand: () => void;
}

export default function CollapsedExerciseCard({ log, exerciseName, onExpand }: Props) {
    const done = log.sets.filter((s) => s.isCompleted).length;
    const worked = log.sets.filter((s) => s.isCompleted && s.setType === 'WORKING').length;
    const complete = worked >= (log.target?.targetSets ?? 0) && done > 0 && done === log.sets.length;
    return (
        <Pressable
            accessibilityRole="button"
            onPress={onExpand}
            className="flex-row items-center gap-3 rounded-2xl bg-surface border border-line p-3 mb-3"
        >
            <Image source={exerciseCover(exerciseName)} style={{ width: 50, height: 50, borderRadius: 14 }} />
            <View className="flex-1">
                <Text className="font-outfit-semibold text-base text-ink">{exerciseName}</Text>
                <Text className="font-outfit text-sm text-muted">
                    {done} / {log.sets.length} {msg('set')}
                    {log.target && ' ' + msg('· Plan') + ' ' + worked + '/' + log.target.targetSets}
                    {log.sets.some((s) => s.clockStarted != null) && ' ' + msg('· Sayaç açık')}
                </Text>
            </View>
            {complete && <Ionicons name="checkmark-circle" size={22} color={Colors.positive} />}
            <Ionicons name="chevron-down" size={18} color={Colors.muted} />
        </Pressable>
    );
}
