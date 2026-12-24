import { msg, locale } from '../../i18n/language';
import { AdviceDetails } from '../AdviceDetails';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useWorkoutStore } from '../../store/workoutStore';
import { getAllExercises } from '../../services/storage/exerciseStorage';
import SetClock from './SetClock';
import { useState, useRef } from 'react';
import { useWindowDimensions, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import ReanimatedSwipeable from 'react-native-gesture-handler/ReanimatedSwipeable';
import ExerciseThumbnail, { exerciseLabel, subtitle } from './ExerciseThumbnail';
import { Colors as C } from '../../constants/theme';

import { ExerciseMetadata } from '../../types/exercise.types';
import { ExerciseLog, WorkoutSet } from '../../types/workout.types';
import {
    canUsePair,
    replacePlannedExercise,
    targetSummary,
    convertLoad,
    parseMeasuredSet,
    Entry,
    kindOf,
    sideSpecific,
    alternating,
    measurementSummary,
} from '../../utils/setEntry';
import RPESelector from './RPESelector';

export type SetRowDraft = Entry;

interface ExerciseCardProps {
    log: ExerciseLog;
    exercise?: ExerciseMetadata;
    perHand: boolean;
    suggestion: ReturnType<typeof import('../../utils/progressionLogic').recentAdvice>;
    getDraft: (s: WorkoutSet) => SetRowDraft;
    updateDraft: (setId: string, field: keyof SetRowDraft, value: string) => void;
    completeSet: (
        logId: string,
        setId: string,
        values: import('../../utils/finalizeWorkout').ConfirmedSet | null,
    ) => void;
    removeSet: (logId: string, setId: string) => void;
    addWarmupSet: (logId: string) => void;
    addDropSet: (logId: string) => void;
    addEmptySets: (logId: string, count: number) => void;
    onCollapse: () => void;
    onRemoveLog: (logId: string) => void;
}

export default function ExerciseCard({
    log,
    exercise,
    perHand,
    suggestion,
    getDraft,
    updateDraft,
    completeSet,
    removeSet,
    addWarmupSet,
    addDropSet,
    addEmptySets,
    onCollapse,
    onRemoveLog,
}: ExerciseCardProps) {
    const [error, setError] = useState('');
    const [choices, setChoices] = useState<ExerciseMetadata[] | null>(null);
    const pristine =
        !!exercise &&
        !!log.target &&
        log.sets.every(
            (row) => !row.isCompleted && !row.entry && !row.intervalPlan && row.clockStarted == null,
        );
    const alternatives = async () => {
        if (!pristine || !exercise) return;
        if (choices) {
            setChoices(null);
            return;
        }
        try {
            const all = await getAllExercises();
            const original = all.find(
                (ex) => !ex.archived && ex.id === log.target?.exerciseId && ex.id !== exercise.id,
            );
            const matches = all.filter(
                (ex) =>
                    ex.id !== original?.id &&
                    !ex.archived &&
                    ex.equipment !== exercise.equipment &&
                    ex.primaryMuscleGroup === exercise.primaryMuscleGroup &&
                    kindOf(ex) === kindOf(exercise) &&
                    sideSpecific(ex) === sideSpecific(exercise) &&
                    ex.primaryMuscles.some((m) => exercise.primaryMuscles.includes(m)),
            );
            setChoices(original ? [original, ...matches.slice(0, 5)] : matches.slice(0, 5));
        } catch {
            setError(msg('Alternatifler yüklenemedi.'));
        }
    };
    const swap = (next: ExerciseMetadata) => {
        if (!pristine || !exercise || !log.target) return;
        const replacement = replacePlannedExercise(
            log,
            exercise,
            next,
            exerciseLabel(exercise.equipment),
            exerciseLabel(next.equipment),
        );
        if (replacement !== log) useWorkoutStore.getState().replaceLog(replacement);
        setChoices(null);
    };
    const pair = canUsePair(exercise);
    const unit = useWorkoutStore((state) => state.activeSession?.unit ?? 'KG');
    const kind = kindOf(exercise),
        bodyweight = kind === 'body',
        cardio = kind === 'cardio',
        timed = kind === 'timed',
        carry = kind === 'carry',
        assisted = kind === 'assisted';
    const name = exercise?.name ?? msg('Hareket');
    const first = log.sets.find((s) => !s.isCompleted);
    const done = log.sets.filter((s) => s.isCompleted).length;

    const sides = sideSpecific(exercise);
    const label = unit === 'KG' ? 'kg' : 'lb';
    const weightLabel = assisted
        ? msg('Destek') + ' ' + label
        : bodyweight
          ? '+ ' + label
          : perHand
            ? label + ' / ' + msg('el')
            : label;
    const fields: [keyof Entry, string][] = cardio
        ? [
              ['minutes', msg('dk')],
              ['seconds', msg('sn')],
              ['distance', 'km'],
          ]
        : timed
          ? [
                ['seconds', msg('Saniye')],
                ['rounds', msg('Tur')],
            ]
          : carry
            ? [
                  ['weight', weightLabel],
                  ['distance', msg('Metre')],
              ]
            : sides
              ? [
                    ['weight', weightLabel],
                    ['reps', msg('Sol')],
                    ['right', msg('Sağ')],
                ]
              : [
                    ['weight', weightLabel],
                    ['reps', alternating(exercise) ? msg('Toplam') : msg('Tekrar')],
                ];
    const clockSet = log.sets.find((s) => s.clockStarted != null) ?? first;
    const lastTap = useRef({ id: '', time: 0 });
    const { width, fontScale } = useWindowDimensions();
    const largeText = fontScale > 1.4;
    const stacked = fontScale > 1.2 || width < (fields.length >= 3 ? 390 : 340);
    const worked = log.sets.filter((s) => s.isCompleted && s.setType === 'WORKING').length;
    // Draft text belongs to the unit used when it was typed. Toggle all rows
    // together and keep the original total in the workout store.
    const changeUnit = (next: boolean) => {
        if (next === perHand) return;
        const converted = log.sets.map((s) => convertLoad(getDraft(s).weight, next, unit));
        if (
            converted.some((v) => v === null || Number(v.replace(',', '.')) > (unit === 'KG' ? 500 : 1102.311))
        ) {
            setError(msg('Önce ağırlık girişini kontrol et.'));
            return;
        }
        useWorkoutStore.getState().replaceLog({
            ...log,
            perHand: next,
            sets: log.sets.map((s, i) => ({ ...s, entry: { ...getDraft(s), weight: converted[i]! } })),
        });
        setError('');
    };

    function toggle(set: WorkoutSet) {
        const now = Date.now();
        if (
            lastTap.current.id === set.id &&
            now - lastTap.current.time >= 0 &&
            now - lastTap.current.time < 250
        )
            return;
        setError('');
        if (!set.isCompleted) {
            const draft = getDraft(set);
            if (set.clockStarted) {
                setError(msg('Süreyi duraklatıp tekrar kaydet.'));
                return;
            }
            const values = parseMeasuredSet(draft, exercise, perHand, unit);
            if (!values) {
                setError(
                    !exercise
                        ? msg('Hareket bilgisi yüklenemedi.')
                        : cardio
                          ? msg('Aktif süre gir. Saniye 0–59, mesafe isteğe bağlı.')
                          : timed
                            ? msg('Toplam saniye gir. Tur sayısı isteğe bağlı.')
                            : carry
                              ? msg('Yükü ve mesafeyi gir.')
                              : sides
                                ? msg('Her iki tarafın tekrarını ve yükü kontrol et.')
                                : assisted
                                  ? msg('Destek miktarı ve 1–100 tekrar gir.')
                                  : msg('1–100 tam tekrar gir.') + ' ' +
                                    (bodyweight
                                        ? msg('Ek yük boş kalabilir.')
                                        : msg(
                                              'Toplam yük 0’dan büyük ve en fazla $0 olmalı.',
                                              unit === 'KG' ? '500 kg' : msg('1102,311 lb'),
                                          )),
                );
                return;
            }
            if (set.trace?.length) values.metric.intervalTimeline = set.trace.join(',');
            completeSet(log.id, set.id, {
                ...values,
                rpe: draft.rpe ? (Number(draft.rpe) as WorkoutSet['rpe']) : undefined,
            });
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        } else completeSet(log.id, set.id, null);
        lastTap.current = { id: set.id, time: now };
    }
    return (
        <GestureHandlerRootView style={styles.card}>
            <View style={styles.row}>
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={msg('$0 hareketini daralt', name)}
                    onPress={onCollapse}
                    style={styles.header}
                >
                    {exercise && !largeText && <ExerciseThumbnail exercise={exercise} />}
                    <View style={{ flex: 1 }}>
                        <Text style={styles.kicker}>
                            {done} / {log.sets.length} SET
                        </Text>
                        <Text style={styles.name} numberOfLines={largeText ? undefined : 2}>
                            {name}
                        </Text>
                        {exercise && !!subtitle(exercise) && (
                            <Text style={styles.label}>{subtitle(exercise)}</Text>
                        )}
                    </View>
                    <Ionicons name="chevron-up" size={17} color={C.muted} />
                </Pressable>
                <Pressable
                    onPress={() => onRemoveLog(log.id)}
                    accessibilityLabel={msg('Hareketi kaldır')}
                    accessibilityRole="button"
                    style={styles.icon}
                >
                    <Ionicons name="trash-outline" size={18} color={C.negative} />
                </Pressable>
            </View>
            {log.target && (
                <Text style={styles.help}>
                    {targetSummary(log, unit, kind)} · {worked}/{log.target.targetSets} {msg('tamamlandı')}
                </Text>
            )}
            {pristine && (
                <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ expanded: choices !== null }}
                    onPress={alternatives}
                    style={{ minHeight: 48, justifyContent: 'center' }}
                >
                    <Text style={styles.link}>
                        {choices ? msg('Alternatifleri kapat') : msg('Ekipman dolu mu? Alternatif seç')}
                    </Text>
                </Pressable>
            )}
            {pristine && choices && (
                <View style={{ gap: 5 }}>
                    <Text style={styles.help}>
                        {choices.length
                            ? msg('Aynı kas grubundan bir hareket seç. Yalnız bu seansta değişir. Yeni ağırlığı kendin gir.')
                            : msg('Bu hareket için farklı ekipman bulunamadı.')}
                    </Text>
                    {choices.map((next) => (
                        <Pressable
                            key={next.id}
                            accessibilityRole="button"
                            onPress={() => swap(next)}
                            style={{
                                backgroundColor: C.tint,
                                borderRadius: 12,
                                minHeight: 48,
                                paddingHorizontal: 10,
                                justifyContent: 'center',
                            }}
                        >
                            <Text style={styles.link}>
                                {next.id === log.target?.exerciseId ? msg('İlk harekete dön ·') + ' ' : ''}
                                {next.name} · {exerciseLabel(next.equipment)}
                            </Text>
                        </Pressable>
                    ))}
                </View>
            )}
            {(cardio ||
                exercise?.equipment === 'MACHINE' ||
                exercise?.equipment === 'CABLE' ||
                exercise?.equipment === 'SMITH_MACHINE') && (
                <View style={{ marginTop: 10, gap: 5 }}>
                    <Text style={styles.label}>{msg('İstasyon veya parkur adı (isteğe bağlı)')}</Text>
                    <TextInput
                        accessibilityLabel={msg('İstasyon veya parkur adı')}
                        maxLength={40}
                        autoCorrect={false}
                        placeholder={cardio ? msg('Örn. Dış parkur veya bant 2') : msg('Örn. Salon A · Makine 3')}
                        placeholderTextColor={C.muted}
                        style={styles.input}
                        value={log.station ?? ''}
                        onChangeText={(station) => useWorkoutStore.getState().setStation(log.id, station)}
                    />
                    <Text style={styles.label}>
                        {msg('Aynı yerdeki setleri karşılaştırmak için aynı etiketi kullan.')}
                    </Text>
                </View>
            )}
            {suggestion?.exerciseId === log.exerciseId && (
                <View style={styles.suggestion}>
                    <Text style={styles.link}>{suggestion.rationale}</Text>
                    <AdviceDetails key={log.exerciseId + ':' + log.station} suggestion={suggestion} />
                </View>
            )}
            {cardio && (
                <Text style={styles.help}>
                    {msg('Aktif süreyi gir veya sayaç kullan. Mesafe eklersen tempo hesaplanır.')}
                </Text>
            )}
            {alternating(exercise) && (
                <Text style={styles.help}>{msg('Dönüşümlü · Tek dambıl yükü ve iki kolun toplam tekrarı.')}</Text>
            )}
            {assisted && <Text style={styles.help}>{msg('Destek miktarı hacme eklenmez.')}</Text>}
            {exercise?.equipment === 'BARBELL' && <Text style={styles.help}>{msg('Bar dahil toplam ağırlık.')}</Text>}
            {(cardio || timed) && clockSet && (
                <SetClock
                    key={clockSet.id}
                    logId={log.id}
                    set={clockSet}
                    draft={getDraft(clockSet)}
                    cardio={cardio}
                />
            )}
            {pair && (
                <View style={[styles.units, largeText && { flexDirection: 'column' }]}>
                    {[true, false].map((one) => (
                        <Pressable
                            key={String(one)}
                            accessibilityRole="button"
                            accessibilityState={{ selected: perHand === one }}
                            onPress={() => changeUnit(one)}
                            style={[styles.choice, perHand === one && styles.chosen]}
                        >
                            <Text style={[styles.link, perHand === one && styles.white]}>
                                {one ? msg('El başına') : msg('Toplam')}
                            </Text>
                        </Pressable>
                    ))}
                </View>
            )}
            {!stacked && (
                <View style={styles.tableHead}>
                    <Text style={[styles.label, styles.index]}>Set</Text>
                    {fields.map(([key, title]) => (
                        <Text key={key} style={[styles.label, styles.col]}>
                            {title}
                        </Text>
                    ))}
                    <Text style={[styles.label, styles.col]}>RPE</Text>
                    <View style={{ width: 48 }} />
                </View>
            )}
            {log.sets.map((s) => {
                const d = getDraft(s);
                const enabled = !s.isCompleted;
                const tag = s.setType === 'WARMUP' ? msg('I') : s.setType === 'DROP' ? msg('A') : s.setNumber;
                return (
                    <ReanimatedSwipeable
                        key={s.id}
                        enabled={enabled && log.sets.length > 1 && s.clockStarted == null}
                        friction={2}
                        rightThreshold={40}
                        onSwipeableOpen={() => removeSet(log.id, s.id)}
                        renderRightActions={() => (
                            <View style={[styles.icon, { backgroundColor: C.negative }]}>
                                <Ionicons name="trash-outline" size={18} color={C.surface} />
                            </View>
                        )}
                        overshootRight={false}
                    >
                        <View
                            style={[
                                styles.setRow,
                                stacked && { flexWrap: 'wrap', gap: 6, padding: 6, marginTop: 8 },
                                first === s && styles.active,
                                s.isCompleted && styles.saved,
                            ]}
                        >
                            <Pressable
                                accessibilityRole="button"
                                accessibilityLabel={msg('$0. seti sil', s.setNumber)}
                                disabled={!enabled || log.sets.length <= 1 || s.clockStarted != null}
                                onPress={() => removeSet(log.id, s.id)}
                                style={[
                                    styles.index,
                                    { minHeight: 48, justifyContent: 'center', alignItems: 'center' },
                                ]}
                            >
                                <Text
                                    accessibilityLabel={
                                        s.setType === 'WARMUP'
                                            ? msg('Isınma')
                                            : s.setType === 'DROP'
                                              ? msg('Azalan yük')
                                              : String(tag)
                                    }
                                    style={styles.label}
                                >
                                    {tag}
                                </Text>
                                {enabled && log.sets.length > 1 && s.clockStarted == null && (
                                    <Ionicons name="remove-circle-outline" color={C.muted} size={16} />
                                )}
                            </Pressable>
                            {fields.map(([key, title]) => (
                                <View
                                    key={key}
                                    style={[
                                        { flex: 1 },
                                        stacked && {
                                            flexBasis: largeText ? '65%' : '35%',
                                            minWidth: largeText ? 138 : 78,
                                        },
                                    ]}
                                >
                                    {stacked && (
                                        <Text style={[styles.label, { textAlign: 'center' }]}>{title}</Text>
                                    )}
                                    <TextInput
                                        accessibilityHint={title}
                                        style={styles.input}
                                        editable={
                                            enabled &&
                                            !(
                                                s.clockStarted != null &&
                                                (key === 'seconds' || key === 'minutes')
                                            ) &&
                                            !(s.intervalPlan && key === 'rounds')
                                        }
                                        accessibilityLabel={
                                            msg('$0. set', s.setNumber) + ' ' +
                                            (key === 'weight' ? msg('ağırlık') : title.toLocaleLowerCase(locale()))
                                        }
                                        placeholder={key === 'weight' ? (bodyweight ? '0' : label) : '—'}
                                        placeholderTextColor={C.muted}
                                        selectTextOnFocus
                                        keyboardType={
                                            key === 'distance' || key === 'weight'
                                                ? 'decimal-pad'
                                                : 'number-pad'
                                        }
                                        value={d[key] ?? ''}
                                        onChangeText={(v) => updateDraft(s.id, key, v)}
                                    />
                                </View>
                            ))}
                            <View style={[styles.col, stacked && { minWidth: largeText ? 120 : 65 }]}>
                                {stacked && <Text style={[styles.label, { textAlign: 'center' }]}>RPE</Text>}
                                <RPESelector
                                    setNumber={s.setNumber}
                                    onClear={() => updateDraft(s.id, 'rpe', '')}
                                    value={d.rpe ? Number(d.rpe) : undefined}
                                    onChange={(v) => updateDraft(s.id, 'rpe', String(v))}
                                    disabled={!enabled}
                                />
                            </View>
                            <Pressable
                                accessibilityRole="checkbox"
                                accessibilityState={{ checked: s.isCompleted }}
                                aria-checked={s.isCompleted}
                                accessibilityLabel={msg('$0. set', s.setNumber) + ' ' + (enabled ? msg('kaydet') : msg('geri al'))}
                                onPress={() => toggle(s)}
                                style={styles.icon}
                            >
                                <Ionicons
                                    name={enabled ? 'checkmark-circle-outline' : 'checkmark-circle'}
                                    size={27}
                                    color={enabled ? C.brand : C.positive}
                                />
                            </Pressable>
                        </View>
                        {s.isCompleted && s.metric && (
                            <Text style={styles.help}>{measurementSummary(s, unit)}</Text>
                        )}
                    </ReanimatedSwipeable>
                );
            })}
            {pair && <Text style={styles.help}>{msg('İki dambıl · Hacim toplam yükle hesaplanır.')}</Text>}
            {bodyweight && <Text style={styles.help}>{msg('Ek ağırlık isteğe bağlı.')}</Text>}
            {log.target && worked < log.target.targetSets && (
                <TextInput
                    accessibilityLabel={msg('Eksik set nedeni')}
                    maxLength={140}
                    placeholder={msg('Eksik set nedeni (isteğe bağlı)')}
                    placeholderTextColor={C.muted}
                    value={log.target.skipReason ?? ''}
                    style={[styles.input, { marginTop: 10 }]}
                    onChangeText={(skipReason) =>
                        useWorkoutStore
                            .getState()
                            .replaceLog({ ...log, target: { ...log.target!, skipReason } })
                    }
                />
            )}
            {!!error && (
                <Text accessibilityRole="alert" style={styles.error}>
                    {error}
                </Text>
            )}
            <View style={[styles.actions, largeText && { flexDirection: 'column' }]}>
                {!cardio && !timed && !carry && (
                    <>
                        <Pressable
                            accessibilityRole="button"
                            style={styles.action}
                            onPress={() => addWarmupSet(log.id)}
                        >
                            <Text style={styles.link}>{msg('+ Isınma')}</Text>
                        </Pressable>
                        <Pressable
                            accessibilityRole="button"
                            style={styles.action}
                            onPress={() => addDropSet(log.id)}
                        >
                            <Text style={styles.link}>{msg('+ Azalan yük')}</Text>
                        </Pressable>
                    </>
                )}
                <Pressable
                    accessibilityRole="button"
                    style={[styles.action, styles.chosen]}
                    onPress={() => addEmptySets(log.id, 1)}
                >
                    <Text style={[styles.link, styles.white]}>{cardio ? msg('+ Etap') : '+ Set'}</Text>
                </Pressable>
            </View>
        </GestureHandlerRootView>
    );
}

const styles = StyleSheet.create({
    card: {
        backgroundColor: C.surface,
        borderColor: C.line,
        borderWidth: 1,
        borderRadius: 22,
        padding: 12,
        marginBottom: 12,
    },
    row: { flexDirection: 'row', alignItems: 'center' },
    header: { flex: 1, minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 10 },
    name: { fontFamily: 'Outfit_700Bold', fontSize: 18, color: C.ink, letterSpacing: -0.4 },
    kicker: { fontFamily: 'Outfit_700Bold', color: C.brand, fontSize: 11, letterSpacing: 1, marginBottom: 4 },
    suggestion: { marginTop: 12, gap: 4 },
    label: { fontFamily: 'Outfit_500Medium', fontSize: 12, color: C.muted },
    link: { fontFamily: 'Outfit_600SemiBold', fontSize: 13, color: C.brand },
    units: { marginTop: 16, padding: 4, borderRadius: 15, flexDirection: 'row', backgroundColor: C.soft },
    choice: {
        minHeight: 48,
        justifyContent: 'center',
        flex: 1,
        alignItems: 'center',
        paddingVertical: 11,
        borderRadius: 12,
    },
    chosen: { backgroundColor: C.brand },
    white: { color: C.surface },
    tableHead: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, marginTop: 5 },
    index: { width: 48, textAlign: 'center' },
    col: { flex: 1, textAlign: 'center' },
    setRow: {
        flexDirection: 'row',
        alignItems: 'center',
        minHeight: 58,
        borderRadius: 14,
        backgroundColor: C.surface,
    },
    active: { backgroundColor: C.tint },
    saved: { backgroundColor: '#E8F8F2' },
    input: {
        minWidth: 0,
        minHeight: 48,
        marginHorizontal: 3,
        borderRadius: 10,
        borderWidth: 1,
        borderColor: C.line,
        backgroundColor: C.surface,
        textAlign: 'center',
        fontFamily: 'Outfit_600SemiBold',
        fontSize: 16,
        color: C.ink,
        paddingHorizontal: 1,
    },
    icon: { width: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
    help: { fontSize: 12, color: C.muted, marginTop: 10 },
    error: { fontSize: 13, color: C.negative, marginTop: 10 },
    actions: { flexDirection: 'row', marginTop: 13, gap: 5 },
    action: {
        flex: 1,
        minHeight: 48,
        borderRadius: 15,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: C.tint,
    },
});
