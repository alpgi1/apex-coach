import { msg } from '../../i18n/language';
import { View, Text, TextInput } from 'react-native';
import type { ExerciseMetadata } from '../../types/exercise.types';
import type { TemplateExercise } from '../../types/workout.types';
import { kindOf, displayLoad, Unit } from '../../utils/setEntry';

type Field =
    | 'targetSets'
    | 'targetRepsMin'
    | 'targetRepsMax'
    | 'targetRpe'
    | 'targetDurationSec'
    | 'targetDistanceM'
    | 'restTargetSeconds'
    | 'targetWeightKg';
type Values = Partial<Record<Field, string>>;
export type Targets = Record<string, Values>;
type Row = { templateExercise: TemplateExercise; exerciseMeta: ExerciseMetadata };

function fields(meta: ExerciseMetadata, unit: Unit) {
    const kind = kindOf(meta);
    const items: [Field, string, number, number][] = [
        ['targetSets', kind === 'cardio' ? msg('Etap') : 'Set', 1, 20],
    ];
    if (kind === 'cardio' || kind === 'timed') items.push(['targetDurationSec', msg('Süre (sn)'), 1, 604800]);
    if (kind === 'cardio' || kind === 'carry') items.push(['targetDistanceM', msg('Mesafe (m)'), 0.001, 999999]);
    if (!['cardio', 'timed', 'carry'].includes(kind))
        items.push(['targetRepsMin', msg('En az tekrar'), 1, 100], ['targetRepsMax', msg('En çok tekrar'), 1, 100]);
    if (!['cardio', 'timed'].includes(kind))
        items.push([
            'targetWeightKg',
            (kind === 'assisted' ? msg('Destek') : kind === 'body' ? msg('Ek yük') : msg('Toplam yük')) +
                (unit === 'KG' ? ' (kg)' : ' (lb)'),
            0,
            500,
        ]);
    items.push(['targetRpe', 'RPE', 5, 10], ['restTargetSeconds', msg('Mola (sn)'), 1, 3600]);
    return items;
}

export function readTargets(rows: Row[], drafts: Targets, unit: Unit): TemplateExercise[] {
    return rows.map(({ templateExercise: te, exerciseMeta: ex }, order) => {
        const out = { ...te, order };
        for (const [field, title, min, max] of fields(ex, unit)) {
            const raw = drafts[te.id]?.[field]?.trim();
            if (raw == null) continue;
            if (!raw && !['targetSets', 'targetRepsMin'].includes(field)) {
                delete out[field];
                continue;
            }
            const value = Number(raw.replace(',', '.'));
            const decimal = ['targetDistanceM', 'targetRpe', 'targetWeightKg'].includes(field);
            const converted =
                field === 'targetWeightKg' && unit === 'LBS' ? Number((value * 0.45359237).toFixed(5)) : value;
            if (
                !/^\d+(?:[.,]\d{1,3})?$/.test(raw) ||
                (!decimal && !Number.isInteger(value)) ||
                converted < min ||
                converted > max
            )
                throw Error(ex.name + ' · ' + title + ' ' + msg('alanını kontrol et.'));
            Object.assign(out, { [field]: converted });
        }
        if ((out.targetRepsMax ?? out.targetRepsMin) < out.targetRepsMin)
            throw Error(ex.name + ' ' + msg('· Tekrar aralığını kontrol et.'));
        return out;
    });
}

export function PlanTargets({
    te,
    meta,
    unit,
    values,
    onChange,
}: {
    te: TemplateExercise;
    meta: ExerciseMetadata;
    unit: Unit;
    values?: Values;
    onChange: (next: Values) => void;
}) {
    return (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {fields(meta, unit).map(([key, title]) => {
                const value = te[key];
                const text =
                    value == null ? '' : key === 'targetWeightKg' ? displayLoad(value, unit) : String(value);
                return (
                    <View key={key} style={{ width: '47%' }}>
                        <Text className="text-muted text-xs mb-1">{title}</Text>
                        <TextInput
                            accessibilityLabel={meta.name + ' ' + title}
                            selectTextOnFocus
                            keyboardType="decimal-pad"
                            placeholder="—"
                            value={values?.[key] ?? text}
                            className="bg-surface text-ink rounded-xl text-center text-base"
                            style={{ minHeight: 44 }}
                            onChangeText={(v) => onChange({ ...values, [key]: v })}
                        />
                    </View>
                );
            })}
        </View>
    );
}
