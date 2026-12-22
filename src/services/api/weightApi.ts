import { apiRequest } from './client';

export interface BodyWeightLogResponse {
    revision?: number;
    zone?: string;
    id: string;
    updatedAt: string;
    date: string; // "YYYY-MM-DD"
    weightKg: number;
    notes: string | null;
}

interface ApiBodyWeightResponse {
    data: BodyWeightLogResponse;
}

interface ApiBodyWeightListResponse {
    data: BodyWeightLogResponse[];
}

export const postBodyWeight = (
    date: string,
    weightKg: number,
    notes?: string,
    baseRevision?: number,
    operationId?: string,
    zone?: string,
): Promise<ApiBodyWeightResponse> =>
    apiRequest('POST', '/api/v1/body-weight', { date, weightKg, notes, baseRevision, operationId, zone });

export const fetchBodyWeights = (): Promise<ApiBodyWeightListResponse> =>
    apiRequest('GET', '/api/v1/body-weight');
