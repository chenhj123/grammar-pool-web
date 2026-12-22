import { useQuery } from '@tanstack/react-query';

import { statsApi } from '@/api/stats';

export const statsKeys = {
  all: ['stats'] as const,
  overview: () => [...statsKeys.all, 'overview'] as const,
  forecast: (days: number) => [...statsKeys.all, 'forecast', days] as const,
  retention: (days: number) => [...statsKeys.all, 'retention', days] as const,
  categories: () => [...statsKeys.all, 'categories'] as const,
};

export function useOverview() {
  return useQuery({ queryKey: statsKeys.overview(), queryFn: () => statsApi.overview() });
}

export function useForecast(days: number) {
  return useQuery({
    queryKey: statsKeys.forecast(days),
    queryFn: () => statsApi.forecast(days),
  });
}

export function useRetention(days: number) {
  return useQuery({
    queryKey: statsKeys.retention(days),
    queryFn: () => statsApi.retention(days),
  });
}

export function useCategories() {
  return useQuery({ queryKey: statsKeys.categories(), queryFn: () => statsApi.categories() });
}
