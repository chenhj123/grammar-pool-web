import type { AnswerCheck, EntryKind, ExerciseDraft, GrammarSuggestion } from './types';

import { AI_TIMEOUT_MS, request } from '@/lib/api-client';

/**
 * The language model answers in minutes, so these calls wait long enough
 * for it. They are never retried automatically: a retry would cost a second
 * call and could finish after the learner has walked away.
 */
const aiOptions = { timeoutMs: AI_TIMEOUT_MS } as const;

export const aiApi = {
  /** A draft of a grammar item. Nothing is saved. */
  suggestGrammar(
    input: { title: string; notes?: string; kind?: EntryKind },
    signal?: AbortSignal,
  ): Promise<GrammarSuggestion> {
    return request<GrammarSuggestion>('/ai/grammar-suggestions', {
      method: 'POST',
      body: input,
      signal,
      ...aiOptions,
    });
  },

  /** Drafts of practice questions. Nothing is saved. */
  suggestExercises(
    input: {
      grammarItemId: string;
      count?: number;
      types?: ('CLOZE' | 'CHOICE' | 'CORRECTION' | 'TRANSLATION')[];
    },
    signal?: AbortSignal,
  ): Promise<ExerciseDraft[]> {
    return request<ExerciseDraft[]>('/ai/exercise-suggestions', {
      method: 'POST',
      body: input,
      signal,
      ...aiOptions,
    });
  },

  /** Judges a sentence the learner wrote to use the grammar point. */
  checkSentence(
    input: { grammarItemId: string; sentence: string },
    signal?: AbortSignal,
  ): Promise<AnswerCheck> {
    return request<AnswerCheck>('/ai/sentence-check', {
      method: 'POST',
      body: input,
      signal,
      ...aiOptions,
    });
  },
};
