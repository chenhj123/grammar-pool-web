import type { AttemptResult, Exercise } from './types';

import { request } from '@/lib/api-client';

export interface ExerciseDraftInput {
  type: 'CLOZE' | 'CHOICE' | 'CORRECTION' | 'TRANSLATION';
  prompt: string;
  options: string[];
  answer: string;
  acceptedAnswers: string[];
  explanation: string;
}

export const exercisesApi = {
  list(grammarItemId: string): Promise<Exercise[]> {
    return request<Exercise[]>('/exercises', { query: { grammarItemId } });
  },

  create(grammarItemId: string, exercises: ExerciseDraftInput[]): Promise<Exercise[]> {
    return request<Exercise[]>('/exercises', {
      method: 'POST',
      body: { grammarItemId, exercises },
    });
  },

  /** Answers a question. A wrong answer goes to the mistake book. */
  attempt(exerciseId: string, answer: string): Promise<AttemptResult> {
    return request<AttemptResult>(`/exercises/${exerciseId}/attempts`, {
      method: 'POST',
      body: { answer },
    });
  },

  remove(exerciseId: string): Promise<void> {
    return request<void>(`/exercises/${exerciseId}`, { method: 'DELETE' });
  },
};
