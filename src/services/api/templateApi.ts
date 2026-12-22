import type { RemoteTemplate } from '../storage/templateStorage';
import { WorkoutTemplate } from '../../types/workout.types';
import { apiRequest } from './client';

interface ApiResponse<T> {
    data: T;
    message?: string;
}

// Backend DTO mapping (frontend 'order' → backend 'sortOrder')
const mapTemplateToBackend = (template: WorkoutTemplate) => ({
    clientId: template.id,
    name: template.name,
    description: template.description ?? null,
    primaryMuscleGroups: template.primaryMuscleGroups,
    exercises: template.exercises.map((e) => ({
        exerciseId: e.exerciseId,
        sortOrder: e.order,
        targetSets: e.targetSets,
        targetRepsMin: e.targetRepsMin,
        targetRepsMax: e.targetRepsMax ?? e.targetRepsMin,
        targetWeightKg: e.targetWeightKg ?? null,
        targetDurationSec: e.targetDurationSec ?? null,
        targetDistanceM: e.targetDistanceM ?? null,
        targetRpe: e.targetRpe ?? null,
        restTargetSeconds: e.restTargetSeconds ?? null,
    })),
});

export const fetchTemplates = (): Promise<ApiResponse<RemoteTemplate[]>> =>
    apiRequest('GET', '/api/v1/templates');

export const createTemplate = (template: WorkoutTemplate): Promise<ApiResponse<RemoteTemplate>> =>
    apiRequest('POST', '/api/v1/templates', mapTemplateToBackend(template));

export const updateTemplate = (
    id: string,
    template: WorkoutTemplate,
    baseRevision: number,
    operationId: string,
): Promise<ApiResponse<RemoteTemplate>> =>
    apiRequest('PUT', `/api/v1/templates/${id}`, {
        ...mapTemplateToBackend(template),
        baseRevision,
        operationId,
    });

export const deleteTemplate = (id: string, baseRevision: number): Promise<ApiResponse<void>> =>
    apiRequest('DELETE', `/api/v1/templates/${id}?baseRevision=${baseRevision}`);
