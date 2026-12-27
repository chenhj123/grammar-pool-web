import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import type { EntryKind, ReviewRating } from '@/api/types';
import { reviewApi } from '@/api/review';

export const reviewKeys = {
  all: ['review'] as const,
  queue: (limit: number, kind?: EntryKind) => [...reviewKeys.all, 'queue', limit, kind] as const,
};

/**
 * The cards to review now. The queue changes with every review, so it is
 * always asked for again when the page is opened. The kind limits the queue
 * to the grammar points or to the expressions.
 */
export function useReviewQueue(limit = 20, kind?: EntryKind) {
  return useQuery({
    queryKey: reviewKeys.queue(limit, kind),
    queryFn: () => reviewApi.queue(limit, kind),
    staleTime: 0,
    refetchOnMount: 'always',
  });
}

/** Records a review and schedules the card's next one. */
export function useSubmitReview() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      cardId,
      rating,
      stage,
      durationMs,
    }: {
      cardId: string;
      rating: ReviewRating;
      stage: number;
      durationMs?: number;
    }) => reviewApi.submit(cardId, { rating, stage, durationMs }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: reviewKeys.all });
    },
  });
}

/** Puts a grammar item into the review plan. */
export function useEnrollCard() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (grammarItemId: string) => reviewApi.enroll(grammarItemId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['grammar'] });
      void queryClient.invalidateQueries({ queryKey: reviewKeys.all });
    },
  });
}

/** Takes a card out of the review plan. The item and the history stay. */
export function useRemoveCard() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (cardId: string) => reviewApi.remove(cardId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['grammar'] });
      void queryClient.invalidateQueries({ queryKey: reviewKeys.all });
    },
  });
}

/** Starts a card over from the first step. */
export function useResetCard() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (cardId: string) => reviewApi.reset(cardId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['grammar'] });
      void queryClient.invalidateQueries({ queryKey: reviewKeys.all });
    },
  });
}
