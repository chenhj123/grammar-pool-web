import { useMutation } from '@tanstack/react-query';

import { aiApi } from '@/api/ai';
import type { EntryKind } from '@/api/types';

/**
 * The calls to the language model. Each one takes an `AbortSignal`, so that
 * the learner can walk away from a call that takes too long.
 */
export function useSuggestGrammar() {
  return useMutation({
    mutationFn: ({
      title,
      notes,
      kind,
      signal,
    }: {
      title: string;
      notes?: string;
      kind?: EntryKind;
      signal?: AbortSignal;
    }) => aiApi.suggestGrammar({ title, notes, kind }, signal),
  });
}

export function useSuggestExercises() {
  return useMutation({
    mutationFn: ({
      grammarItemId,
      count,
      types,
      signal,
    }: {
      grammarItemId: string;
      count?: number;
      types?: ('CLOZE' | 'CHOICE' | 'CORRECTION' | 'TRANSLATION')[];
      signal?: AbortSignal;
    }) => aiApi.suggestExercises({ grammarItemId, count, types }, signal),
  });
}

export function useCheckSentence() {
  return useMutation({
    mutationFn: ({
      grammarItemId,
      sentence,
      signal,
    }: {
      grammarItemId: string;
      sentence: string;
      signal?: AbortSignal;
    }) => aiApi.checkSentence({ grammarItemId, sentence }, signal),
  });
}
