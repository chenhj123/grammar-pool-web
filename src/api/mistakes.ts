import type { Mistake, Page } from './types';

import { request } from '@/lib/api-client';

export const mistakesApi = {
  list(
    status: 'open' | 'resolved' | 'all' = 'open',
    page = 1,
    pageSize = 20,
  ): Promise<Page<Mistake>> {
    return request<Page<Mistake>>('/mistakes', {
      query: { status, page, pageSize },
    });
  },

  /** Replaces the learner's note. A null note clears it. */
  updateNote(id: string, note: string | null): Promise<Mistake> {
    return request<Mistake>(`/mistakes/${id}`, {
      method: 'PATCH',
      body: { note },
    });
  },

  resolve(id: string): Promise<Mistake> {
    return request<Mistake>(`/mistakes/${id}/resolve`, { method: 'POST' });
  },

  remove(id: string): Promise<void> {
    return request<void>(`/mistakes/${id}`, { method: 'DELETE' });
  },
};
