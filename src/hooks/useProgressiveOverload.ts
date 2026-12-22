import { useRef, useState } from 'react';
import { getRecentExerciseHistory } from '../services/storage/workoutStorage';
import { recentAdvice } from '../utils/progressionLogic';
import type { Unit } from '../utils/setEntry';

export const useProgressiveOverload = () => {
    const [suggestion, setSuggestion] = useState<ReturnType<typeof recentAdvice>>(null);
    const request = useRef(0);
    const fetchSuggestion = async (
        id: string,
        targetRpe: number,
        unit: Unit,
        target?: import('../types/workout.types').TemplateExercise,
        station?: string,
    ) => {
        const version = ++request.current;
        setSuggestion(null);
        const history = await getRecentExerciseHistory(id, 24, station).catch(() => []);
        if (request.current === version)
            setSuggestion(recentAdvice(history, id, targetRpe, unit, target, station));
    };
    return { suggestion, fetchSuggestion };
};
