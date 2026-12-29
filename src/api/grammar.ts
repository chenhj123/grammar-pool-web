import type { EntryKind, GrammarFacets, GrammarItem, Page } from './types';

import { request } from '@/lib/api-client';

export interface GrammarContentInput {
  kind: EntryKind;
  title: string;
  category: string;
  summary: string;
  explanation: string;
  usageNotes: string;
  examples: { sentence: string; translation: string; note?: string }[];
  pitfalls: { wrong: string; correct: string; explanation?: string }[];
}

export interface CreateGrammarItemInput extends GrammarContentInput {
  source?: 'MANUAL' | 'AI_ASSISTED';
  addToReview?: boolean;
}

/**
 * Every field optional, and a field that is left out keeps its value. The
 * two lists are replaced as a whole when they are sent.
 */
export type UpdateGrammarItemInput = Partial<GrammarContentInput>;

export type ListGrammarItemsQuery = {
  page?: number;
  pageSize?: number;
  category?: string;
  keyword?: string;
  kind?: EntryKind;
  sort?: 'newest' | 'oldest' | 'title';
};

export const grammarApi = {
  list(query: ListGrammarItemsQuery = {}): Promise<Page<GrammarItem>> {
    return request<Page<GrammarItem>>('/grammar-items', { query });
  },

  facets(): Promise<GrammarFacets> {
    return request<GrammarFacets>('/grammar-items/facets');
  },

  get(id: string): Promise<GrammarItem> {
    return request<GrammarItem>(`/grammar-items/${id}`);
  },

  create(input: CreateGrammarItemInput): Promise<GrammarItem> {
    return request<GrammarItem>('/grammar-items', {
      method: 'POST',
      body: input,
    });
  },

  update(id: string, input: UpdateGrammarItemInput): Promise<GrammarItem> {
    return request<GrammarItem>(`/grammar-items/${id}`, {
      method: 'PATCH',
      body: input,
    });
  },

  remove(id: string): Promise<void> {
    return request<void>(`/grammar-items/${id}`, { method: 'DELETE' });
  },
};
