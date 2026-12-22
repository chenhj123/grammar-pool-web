import type { CategoryStat, ForecastPoint, RetentionPoint, StatsOverview } from './types';

import { request } from '@/lib/api-client';

export const statsApi = {
  overview(): Promise<StatsOverview> {
    return request<StatsOverview>('/stats/overview');
  },

  /** The cards that come due on each of the next days. */
  forecast(days = 30): Promise<ForecastPoint[]> {
    return request<ForecastPoint[]>('/stats/forecast', { query: { days } });
  },

  /** The reviews and the remembered cards of each day. */
  retention(days = 30): Promise<RetentionPoint[]> {
    return request<RetentionPoint[]>('/stats/retention', { query: { days } });
  },

  categories(): Promise<CategoryStat[]> {
    return request<CategoryStat[]>('/stats/categories');
  },
};
