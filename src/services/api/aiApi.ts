import { msg } from '../../i18n/language';
import { randomUUID } from 'expo-crypto';
import { apiRequest } from './client';

interface AiChatApiResponse {
    success: boolean;
    data: { message: string; tokensUsed: number };
}

interface AiInsightsApiResponse {
    success: boolean;
    data: { insights: string; workoutsAnalyzed: number; tokensUsed: number };
}

export interface TrainingPreview {
    text: string;
    workoutsAnalyzed: number;
    digest: string;
    partial: boolean;
}
export interface SharingChoice {
    history: boolean;
    training?: TrainingPreview;
}
export type ChatHistory = { role: string; text: string }[];

export function boundedHistory(history: ChatHistory): ChatHistory {
    return history
        .slice(-12)
        .map(({ role, text }) => {
            // Avoid splitting emoji into malformed UTF-16 at the provider's string boundary.
            const cut = text.slice(0, 2000).replace(/[\uD800-\uDBFF]$/, '');
            return { role, text: cut };
        })
        .filter((entry) => entry.text.trim());
}

export async function trainingPreview(days = 7) {
    const { data } = await apiRequest<{ data: TrainingPreview }>('GET', '/api/v1/ai/preview?days=' + days);
    if (!/^[a-f0-9]{64}$/.test(data.digest) || !data.text || data.text.length > 12000)
        throw new Error(msg('Özet doğrulanamadı.'));
    return data;
}

export const sendChatMessage = (
    message: string,
    history: ChatHistory,
    training?: TrainingPreview,
    id: string = randomUUID(),
): Promise<AiChatApiResponse> => {
    const body = {
        message,
        shareTraining: !!training,
        ...(training ? { trainingDigest: training.digest } : {}),
        conversationHistory: boundedHistory(history),
    };
    return apiRequest('POST', '/api/v1/ai/chat', body, { requestId: id });
};

export const requestAiInsights = (
    dayRange: number,
    approved: TrainingPreview,
): Promise<AiInsightsApiResponse> =>
    apiRequest('POST', '/api/v1/ai/insights', {
        dayRange,
        shareTraining: true,
        trainingDigest: approved.digest,
    });
