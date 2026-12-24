import { msg } from '../../i18n/language';
import { Colors } from '../../constants/theme';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';

import { Alert, LayoutAnimation, Platform, Pressable, UIManager, View } from 'react-native';
import { ExerciseLog } from '../../types/workout.types';
import CollapsedExerciseCard from './CollapsedExerciseCard';
import ExerciseCard, { type SetRowDraft } from './ExerciseCard';
import { WorkoutSet } from '../../types/workout.types';
import { ExerciseMetadata } from '../../types/exercise.types';

// Enable LayoutAnimation on Android
if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
    UIManager.setLayoutAnimationEnabledExperimental(true);
}

interface DraggableExerciseListProps {
    logs: ExerciseLog[];
    expandedLogId: string | null;
    exerciseMap: Record<string, ExerciseMetadata>;
    suggestion: ReturnType<typeof import('../../utils/progressionLogic').recentAdvice>;
    cardPositions: React.MutableRefObject<Record<string, number>>;
    getDraft: (s: WorkoutSet) => SetRowDraft;
    updateDraft: (setId: string, field: keyof SetRowDraft, value: string) => void;
    perHandByLog: Record<string, boolean>;
    completeSet: (
        logId: string,
        setId: string,
        values: import('../../utils/finalizeWorkout').ConfirmedSet | null,
    ) => void;
    removeSet: (logId: string, setId: string) => void;
    addWarmupSet: (logId: string) => void;
    addDropSet: (logId: string) => void;
    addEmptySets: (logId: string, count: number, weightKg?: number) => void;
    onExpand: (logId: string) => void;
    onCollapse: () => void;
    onReorder: (fromIndex: number, toIndex: number) => void;
    onRemoveLog: (logId: string) => void;
}

export default function DraggableExerciseList({
    logs,
    expandedLogId,
    exerciseMap,
    suggestion,
    cardPositions,
    getDraft,
    updateDraft,
    perHandByLog,
    completeSet,
    removeSet,
    addWarmupSet,
    addDropSet,
    addEmptySets,
    onExpand,
    onCollapse,
    onReorder,
    onRemoveLog,
}: DraggableExerciseListProps) {
    const handleRemoveLog = (log: ExerciseLog) => {
        const hasCompletedSets = log.sets.some((s) => s.isCompleted || s.clockStarted != null || s.entry);
        if (hasCompletedSets) {
            Alert.alert(msg('Hareket kaldırılsın mı?'), msg('Bu harekete ait tüm girişler silinecek.'), [
                { text: msg('Vazgeç'), style: 'cancel' },
                { text: msg('Kaldır'), style: 'destructive', onPress: () => onRemoveLog(log.id) },
            ]);
        } else {
            onRemoveLog(log.id);
        }
    };
    const handleMoveUp = (index: number) => {
        if (index === 0) return;
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
        onReorder(index, index - 1);
    };

    const handleMoveDown = (index: number) => {
        if (index === logs.length - 1) return;
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
        onReorder(index, index + 1);
    };

    return (
        <>
            {logs.map((log, index) => {
                const isExpanded = log.id === expandedLogId;
                const isFirst = index === 0;
                const isLast = index === logs.length - 1;

                return (
                    <View
                        key={log.id}
                        onLayout={(e) => {
                            cardPositions.current[log.id] = e.nativeEvent.layout.y;
                        }}
                    >
                        {isExpanded ? (
                            <ExerciseCard
                                log={log}
                                exercise={exerciseMap[log.exerciseId]}
                                perHand={!!perHandByLog[log.id]}
                                suggestion={suggestion}
                                getDraft={getDraft}
                                updateDraft={updateDraft}
                                completeSet={completeSet}
                                removeSet={removeSet}
                                addWarmupSet={addWarmupSet}
                                addDropSet={addDropSet}
                                addEmptySets={addEmptySets}
                                onCollapse={onCollapse}
                                onRemoveLog={() => handleRemoveLog(log)}
                            />
                        ) : (
                            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                                {/* Collapsed card — takes up the flex space */}
                                <View style={{ flex: 1 }}>
                                    <CollapsedExerciseCard
                                        log={log}
                                        exerciseName={exerciseMap[log.exerciseId]?.name ?? msg('Hareket')}
                                        onExpand={() => onExpand(log.id)}
                                    />
                                </View>

                                {/* Reorder controls */}
                                {logs.length > 1 && (
                                    <View style={{ marginLeft: 6, alignItems: 'center', gap: 2 }}>
                                        {/* Move Up */}
                                        <Pressable
                                            accessibilityRole="button"
                                            accessibilityLabel={
                                                (exerciseMap[log.exerciseId]?.name ?? msg('Hareket')) +
                                                ' ' + msg('yukarı taşı')
                                            }
                                            onPress={() => handleMoveUp(index)}
                                            disabled={isFirst}
                                            style={({ pressed }) => ({
                                                width: 48,
                                                height: 48,
                                                borderRadius: 8,
                                                backgroundColor: pressed ? Colors.tint : Colors.soft,
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                            })}
                                        >
                                            <Ionicons
                                                name="chevron-up"
                                                size={16}
                                                color={isFirst ? Colors.line : Colors.brand}
                                            />
                                        </Pressable>

                                        {/* Move Down */}
                                        <Pressable
                                            accessibilityRole="button"
                                            accessibilityLabel={
                                                (exerciseMap[log.exerciseId]?.name ?? msg('Hareket')) + ' ' + msg('aşağı taşı')
                                            }
                                            onPress={() => handleMoveDown(index)}
                                            disabled={isLast}
                                            style={({ pressed }) => ({
                                                width: 48,
                                                height: 48,
                                                borderRadius: 8,
                                                backgroundColor: pressed ? Colors.tint : Colors.soft,
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                            })}
                                        >
                                            <Ionicons
                                                name="chevron-down"
                                                size={16}
                                                color={isLast ? Colors.line : Colors.brand}
                                            />
                                        </Pressable>
                                    </View>
                                )}
                            </View>
                        )}
                    </View>
                );
            })}
        </>
    );
}
