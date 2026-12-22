import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { grammarApi, type ListGrammarItemsQuery } from '@/api/grammar';

export const grammarKeys = {
  all: ['grammar'] as const,
  facets: () => [...grammarKeys.all, 'facets'] as const,
  list: (query: ListGrammarItemsQuery) => [...grammarKeys.all, 'list', query] as const,
  detail: (id: string) => [...grammarKeys.all, 'detail', id] as const,
};

export function useGrammarFacets() {
  return useQuery({
    queryKey: grammarKeys.facets(),
    queryFn: () => grammarApi.facets(),
    // The categories and tags change only when an item does.
    staleTime: 5 * 60_000,
  });
}

export function useGrammarItems(query: ListGrammarItemsQuery) {
  return useQuery({
    queryKey: grammarKeys.list(query),
    queryFn: () => grammarApi.list(query),
  });
}

export function useGrammarItem(id: string) {
  return useQuery({
    queryKey: grammarKeys.detail(id),
    queryFn: () => grammarApi.get(id),
    enabled: id.length > 0,
  });
}

export function useCreateGrammarItem() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: grammarApi.create,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: grammarKeys.all });
    },
  });
}

export function useUpdateGrammarItem() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: Parameters<typeof grammarApi.update>[1] }) =>
      grammarApi.update(id, input),
    onSuccess: (item) => {
      queryClient.setQueryData(grammarKeys.detail(item.id), item);
      void queryClient.invalidateQueries({ queryKey: grammarKeys.all });
    },
  });
}

export function useDeleteGrammarItem() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => grammarApi.remove(id),
    onSuccess: (_answer, id) => {
      queryClient.removeQueries({ queryKey: grammarKeys.detail(id) });
      void queryClient.invalidateQueries({ queryKey: grammarKeys.all });
    },
  });
}

/**
 * Imports items from a file. The rows that do not fit are reported, not
 * refused: the rest are imported.
 */
export function useImportGrammarItems() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      file,
      format,
      addToReview,
    }: {
      file: File;
      format: 'json' | 'csv';
      addToReview: boolean;
    }) => grammarApi.import(file, format, addToReview),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: grammarKeys.all });
    },
  });
}

/** Downloads every item as a file. */
export function useExportGrammarItems() {
  return useMutation({
    mutationFn: (format: 'json' | 'csv') => grammarApi.export(format),
    onSuccess: ({ blob, filename }) => {
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    },
  });
}
