import { englishGuideFor } from '../src/i18n/englishGuides';
import { getLanguage } from '../src/i18n/language';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import CustomExerciseEditor from '../src/components/workout/CustomExerciseEditor';
import ExerciseThumbnail from '../src/components/workout/ExerciseThumbnail';
import { catalogText, muscleName } from '../src/constants/catalogText';
import { Colors } from '../src/constants/theme';
import { flagContent, isFlagged } from '../src/services/api/exerciseApi';
import {
    getExerciseById,
    saveCustomExercise,
    StaleExerciseError,
    toggleFavorite,
} from '../src/services/storage/exerciseStorage';
import { guideFor, contentVersion } from '../src/services/storage/instructionsMigration';
import type { ExerciseMetadata, SpecificMuscle } from '../src/types/exercise.types';
import { kindOf } from '../src/utils/setEntry';

const muscleNames = (list: SpecificMuscle[]) => list.map(muscleName).join(' · ');
function Action({ label, press }: { label: string; press: () => void }) {
    return (
        <Pressable
            accessibilityRole="button"
            className="bg-tint rounded-2xl my-1 px-4 justify-center items-center min-h-12"
            onPress={press}
        >
            <Text className="font-outfit-semibold text-brand">{label}</Text>
        </Pressable>
    );
}
export default function ExerciseDetailScreen() {
    const { detail: copy, reasons, patterns, modes, hints, groups, equipment } = catalogText();
    const router = useRouter();
    const { id } = useLocalSearchParams<{ id: string }>();
    const [item, setItem] = useState<ExerciseMetadata | null>();
    const [editing, setEditing] = useState(false);
    const [error, setError] = useState('');
    const [version, bump] = useState(0);
    const [report, setReport] = useState(false);
    const [flagged, setFlagged] = useState(false);
    const retry = () => bump((n) => n + 1);
    useEffect(() => {
        let active = true;
        setItem(undefined);
        setError('');
        setReport(false);
        setEditing(false);
        (async () => {
            try {
                const entry = typeof id === 'string' ? await getExerciseById(id) : null;
                if (!active) return;
                setFlagged(!!entry && !entry.isCustom && isFlagged(entry.id));
                setItem(entry);
            } catch {
                if (active) {
                    setError(copy.readError);
                    setItem(null);
                }
            }
        })();
        return () => {
            active = false;
        };
    }, [id, version]);
    const save = async (update: () => Promise<void> | void) => {
        try {
            await update();
            retry();
        } catch (e) {
            setError(e instanceof StaleExerciseError ? copy.stale : copy.saveError);
        }
    };
    const guide = item && guideFor(item);
    const instructions = item && getLanguage() === 'en' ? englishGuideFor(item) : guide?.text;
    const subtitle = item?.isCustom ? copy.custom + ' · ' + item.id.slice(-6) : getLanguage() === 'tr' ? guide?.title : undefined;
    const back = () => (router.canGoBack() ? router.back() : router.replace('/exercises'));
    return (
        <SafeAreaView className="bg-canvas flex-1">
            <View className="flex-row items-center px-5 py-2">
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={copy.back}
                    className="w-12 h-12 items-center justify-center bg-surface rounded-full"
                    onPress={back}
                >
                    <Ionicons name="arrow-back" size={22} color={Colors.ink} />
                </Pressable>
                <Text
                    accessibilityRole="header"
                    className="text-ink flex-1 text-center font-outfit-bold text-lg"
                >
                    {copy.title}
                </Text>
                <Pressable
                    accessibilityRole="button"
                    disabled={!item}
                    accessibilityLabel={item?.favorite ? copy.unfavorite : copy.favorite}
                    className="w-12 h-12 items-center justify-center"
                    onPress={() => item && save(() => toggleFavorite(item.id))}
                >
                    <Ionicons name={item?.favorite ? 'star' : 'star-outline'} size={24} color={Colors.brand} />
                </Pressable>
            </View>
            <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 64 }}>
                {item === undefined ? (
                    <ActivityIndicator color={Colors.brand} />
                ) : !item ? (
                    <Text className="text-ink">{error || copy.missing}</Text>
                ) : (
                    <>
                        <ExerciseThumbnail key={version} exercise={item} large hidden={flagged} />
                        <Text className="font-outfit-bold text-ink text-2xl mt-5">{item.name}</Text>
                        {subtitle && (
                            <Text className="text-brand text-base font-outfit-semibold mt-1">{subtitle}</Text>
                        )}
                        {item.archived && (
                            <Text className="text-muted mt-2">
                                {item.isCustom ? copy.archived : copy.removed}
                            </Text>
                        )}
                        <Text className="text-muted mt-2">
                            {groups[item.primaryMuscleGroup]} · {equipment[item.equipment]}
                        </Text>
                        <View className="p-5 bg-surface rounded-3xl mt-5">
                            <Text className="text-ink font-outfit-bold text-lg">{copy.logging}</Text>
                            <Text className="text-ink text-base mt-2">
                                {modes[kindOf(item)]}
                                {item.loadPattern && item.loadPattern !== 'standard'
                                    ? ' · ' + patterns[item.loadPattern]
                                    : ''}
                            </Text>
                            <Text className="text-muted mt-1">
                                {kindOf(item) === 'strength' &&
                                (item.loadPattern === 'paired' || item.loadPattern === 'pairedSides')
                                    ? hints.paired
                                    : hints[kindOf(item)]}
                            </Text>
                            {!!item.primaryMuscles.length && (
                                <Text className="text-muted mt-4">
                                    {copy.primary} · {muscleNames(item.primaryMuscles)}
                                </Text>
                            )}
                            {!!item.secondaryMuscles?.length && (
                                <Text className="text-muted mt-2">
                                    {copy.secondary} · {muscleNames(item.secondaryMuscles)}
                                </Text>
                            )}
                        </View>
                        <View className="p-5 bg-surface rounded-3xl my-4">
                            <Text className="text-ink text-lg font-outfit-bold">
                                {item.isCustom ? copy.note : copy.guide}
                            </Text>
                            <Text className="text-ink mt-2 text-base leading-6">
                                {item.isCustom
                                    ? item.instructions || copy.noNote
                                    : flagged
                                      ? copy.reported
                                      : instructions || copy.noGuide}
                            </Text>
                            {guide && (
                                <Text className="text-muted mt-3 text-xs">
                                    {copy.guideVersion(contentVersion)}
                                </Text>
                            )}
                        </View>
                        {item.isCustom ? (
                            <>
                                <Action label={copy.edit} press={() => setEditing(true)} />
                                <Action
                                    label={item.archived ? copy.restore : copy.archive}
                                    press={() =>
                                        save(() =>
                                            saveCustomExercise({ ...item, archived: !item.archived }, item),
                                        )
                                    }
                                />
                                <Text className="text-muted text-sm mt-2">{copy.keepHistory}</Text>
                                {editing && (
                                    <CustomExerciseEditor
                                        initial={item}
                                        onClose={() => {
                                            setEditing(false);
                                            retry();
                                        }}
                                        onSaved={() => {
                                            setEditing(false);
                                            retry();
                                        }}
                                    />
                                )}
                            </>
                        ) : (
                            !flagged && (
                                <>
                                    <Action
                                        label={report ? copy.cancel : copy.report}
                                        press={() => setReport((v) => !v)}
                                    />
                                    {report && (
                                        <>
                                            <Text className="text-muted my-3">{copy.reportHint}</Text>
                                            {(Object.keys(reasons) as (keyof typeof reasons)[]).map((k) => (
                                                <Action
                                                    key={k}
                                                    label={reasons[k]}
                                                    press={() => save(() => flagContent(item.id, k))}
                                                />
                                            ))}
                                        </>
                                    )}
                                </>
                            )
                        )}
                        {!!error && (
                            <Text accessibilityRole="alert" className="text-ink my-2">
                                {error}
                            </Text>
                        )}
                    </>
                )}
                {item !== undefined && (
                    <Action label={error || !item ? copy.retry : copy.reload} press={retry} />
                )}
            </ScrollView>
        </SafeAreaView>
    );
}
