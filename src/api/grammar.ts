import type { EntryKind, GrammarFacets, GrammarItem, ImportResult, Page } from './types';

import { rawRequest, request } from '@/lib/api-client';
import { buildMultipartBody } from '@/lib/multipart';

export interface GrammarContentInput {
  kind: EntryKind;
  title: string;
  category: string;
  tags: string[];
  summary: string;
  explanation: string;
  usageNotes: string;
  difficulty: number;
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
  tag?: string;
  keyword?: string;
  difficulty?: number;
  source?: 'MANUAL' | 'AI_ASSISTED';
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

  /**
   * Downloads every item as a file. The request carries the bearer token,
   * so it cannot be a plain link; the file name comes from the answer.
   */
  async export(format: 'json' | 'csv'): Promise<{ blob: Blob; filename: string }> {
    const response = await rawRequest('/grammar-items/export', { query: { format } });
    const blob = await response.blob();
    const disposition = response.headers.get('Content-Disposition') ?? '';
    const filename = /filename="([^"]+)"/.exec(disposition)?.[1] ?? `grammar-pool.${format}`;
    return { blob, filename };
  },

  async import(file: File, format: 'json' | 'csv', addToReview: boolean): Promise<ImportResult> {
    const { body, contentType } = buildMultipartBody(
      [
        { name: 'format', value: format },
        { name: 'addToReview', value: addToReview ? 'true' : 'false' },
      ],
      {
        field: 'file',
        filename: file.name,
        contentType: file.type || 'application/octet-stream',
        data: new Uint8Array(await file.arrayBuffer()),
      },
    );
    return request<ImportResult>('/grammar-items/import', {
      method: 'POST',
      rawBody: body,
      headers: { 'Content-Type': contentType },
    });
  },
};
