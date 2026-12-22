import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { exercisesApi, type ExerciseDraftInput } from '@/api/exercises';

export const exerciseKeys = {
  all: ['exercises'] as const,
  list: (grammarItemId: string) => [...exerciseKeys.all, 'list', grammarItemId] as const,
};

export function useExercises(grammarItemId: string) {
  return useQuery({
    queryKey: exerciseKeys.list(grammarItemId),
    queryFn: () => exercisesApi.list(grammarItemId),
    enabled: grammarItemId.length > 0,
  });
}

/** Answers a question. A wrong answer goes to the mistake book. */
export function useSubmitAttempt() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, answer }: { id: string; answer: string }) =>
      exercisesApi.attempt(id, answer),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['mistakes'] });
    },
  });
}

/** Saves practice questions for an item. */
export function useCreateExercises() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      grammarItemId,
      exercises,
    }: {
      grammarItemId: string;
      exercises: ExerciseDraftInput[];
    }) => exercisesApi.create(grammarItemId, exercises),
    onSuccess: (_answer, variables) => {
      void queryClient.invalidateQueries({
        queryKey: exerciseKeys.list(variables.grammarItemId),
      });
    },
  });
}
