import type { NotificationSettings } from './types';

import { request } from '@/lib/api-client';

export interface UpdateNotificationSettingsInput {
  enabled?: boolean;
  email?: string;
  /** A 24-hour time of day, `HH:mm`. */
  notifyAt?: string;
}

export const notificationsApi = {
  get(): Promise<NotificationSettings> {
    return request<NotificationSettings>('/notification-settings');
  },

  update(input: UpdateNotificationSettingsInput): Promise<NotificationSettings> {
    return request<NotificationSettings>('/notification-settings', {
      method: 'PATCH',
      body: input,
    });
  },

  /** Sends a test message to the configured address. */
  sendTest(): Promise<{ sent: boolean; to: string }> {
    return request<{ sent: boolean; to: string }>('/notification-settings/test', {
      method: 'POST',
    });
  },
};
