import type {
  EntryKind,
  ReviewCard,
  ReviewQueue,
  ReviewRating,
  SubmitReviewResponse,
} from './types';

import { request } from '@/lib/api-client';

export const reviewApi = {
  /** Puts a grammar item into the review plan. */
  enroll(grammarItemId: string): Promise<ReviewCard> {
    return request<ReviewCard>('/review/cards', {
      method: 'POST',
      body: { grammarItemId },
    });
  },

  /** The cards to review now: the due ones first, then the new ones. */
  queue(limit = 20, kind?: EntryKind): Promise<ReviewQueue> {
    return request<ReviewQueue>('/review/queue', { query: { limit, kind } });
  },

  /**
   * Records a review. The `stage` is the one the queue showed: the API
   * refuses a submission that does not match the card's current stage, so
   * that a repeated submission cannot push the card forward twice.
   */
  submit(
    cardId: string,
    input: { rating: ReviewRating; stage: number; durationMs?: number },
  ): Promise<SubmitReviewResponse> {
    return request<SubmitReviewResponse>(`/review/cards/${cardId}/reviews`, {
      method: 'POST',
      body: input,
    });
  },

  /** Starts a card over from the first step, a mastered one included. */
  reset(cardId: string): Promise<ReviewCard> {
    return request<ReviewCard>(`/review/cards/${cardId}/reset`, { method: 'POST' });
  },

  remove(cardId: string): Promise<void> {
    return request<void>(`/review/cards/${cardId}`, { method: 'DELETE' });
  },
};
