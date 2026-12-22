import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { mistakesApi } from '@/api/mistakes';

export type MistakeStatus = 'open' | 'resolved' | 'all';

export const mistakeKeys = {
  all: ['mistakes'] as const,
  list: (status: MistakeStatus, page: number) =>
    [...mistakeKeys.all, 'list', status, page] as const,
};

export function useMistakes(status: MistakeStatus, page: number) {
  return useQuery({
    queryKey: mistakeKeys.list(status, page),
    queryFn: () => mistakesApi.list(status, page),
  });
}

/** Replaces the learner's note. A null note clears it. */
export function useUpdateMistakeNote() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, note }: { id: string; note: string | null }) =>
      mistakesApi.updateNote(id, note),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: mistakeKeys.all });
    },
  });
}

/** Marks an open mistake as learned. */
export function useResolveMistake() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => mistakesApi.resolve(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: mistakeKeys.all });
    },
  });
}

export function useDeleteMistake() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => mistakesApi.remove(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: mistakeKeys.all });
    },
  });
}
