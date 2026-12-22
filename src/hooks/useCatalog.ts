import { useCallback, useEffect, useState } from 'react';
import { ExerciseMetadata, MuscleGroup } from '../types/exercise.types';
import { searchExercises, toggleFavorite } from '../services/storage/exerciseStorage';
import { kindOf } from '../utils/setEntry';
import { useSync } from '../services/sync';

export const catalogFilters = [
    'Kardiyo',
    'Favoriler',
    'Son kullanılan',
    'Kişisel',
    'Dambıl',
    'Bar',
    'Vücut ağırlığı',
    'Makine',
    'Kablo',
    'Smith',
    'Kettlebell',
    'Diğer',
] as const;
export const libraryFilters = [...catalogFilters.slice(0, 4), 'Arşiv', ...catalogFilters.slice(4)] as const;
type Filter = (typeof libraryFilters)[number];
const gear: Partial<Record<Filter, string>> = {
    Kablo: 'CABLE',
    Smith: 'SMITH_MACHINE',
    Kettlebell: 'KETTLEBELL',
    Diğer: 'OTHER',
    Dambıl: 'DUMBBELL',
    Bar: 'BARBELL',
    'Vücut ağırlığı': 'BODYWEIGHT',
    Makine: 'MACHINE',
};
export function useCatalog(visible = true) {
    const [query, setQuery] = useState(''),
        [group, setGroup] = useState<MuscleGroup | null>(null);
    const [filter, setFilter] = useState<Filter | null>(null);
    const [exercises, setExercises] = useState<ExerciseMetadata[]>([]);
    const [isLoading, setLoading] = useState(true);
    const [failed, setFailed] = useState(false);
    const [version, refresh] = useState(0);
    const retry = useCallback(() => refresh((n) => n + 1), []);
    const last = useSync((s) => s.revision);
    useEffect(() => {
        if (!visible) {
            setQuery('');
            setGroup(null);
            setFilter(null);
            setExercises([]);
            return;
        }
        let active = true;
        setLoading(true);
        setFailed(false);
        const timer = setTimeout(
            async () => {
                try {
                    const all = await searchExercises({
                        archived: filter === 'Arşiv',
                        name: query,
                        muscleGroup: group ?? undefined,
                    });
                    if (filter === 'Son kullanılan')
                        all.sort((a, b) => (b.lastUsed ?? '').localeCompare(a.lastUsed ?? ''));
                    if (!active) return;
                    setExercises(
                        all.filter((e) => {
                            switch (filter) {
                                case null:
                                case 'Arşiv':
                                    return true;
                                case 'Kişisel':
                                    return e.isCustom;
                                case 'Kardiyo':
                                    return kindOf(e) === 'cardio';
                                case 'Favoriler':
                                    return e.favorite;
                                case 'Son kullanılan':
                                    return !!e.lastUsed;
                                default:
                                    return e.equipment === gear[filter];
                            }
                        }),
                    );
                } catch {
                    if (active) {
                        setExercises([]);
                        setFailed(true);
                    }
                } finally {
                    if (active) setLoading(false);
                }
            },
            query ? 140 : 0,
        );
        return () => {
            active = false;
            clearTimeout(timer);
        };
    }, [visible, query, group, filter, version, last]);
    return {
        query,
        setQuery,
        filter,
        setFilter,
        group,
        setGroup,
        exercises,
        isLoading,
        failed,
        retry,
        clear: () => {
            setQuery('');
            setFilter(null);
            setGroup(null);
            retry();
        },
        handleSearch: setQuery,
        handleGroupPress: (g: MuscleGroup) => setGroup((prev) => (prev === g ? null : g)),
        star: async (id: string) => {
            try {
                await toggleFavorite(id);
            } catch {
                setFailed(true);
                return;
            }
            refresh((n) => n + 1);
        },
    };
}
