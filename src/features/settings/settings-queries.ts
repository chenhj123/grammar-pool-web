import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { authApi } from '@/api/auth';
import { notificationsApi } from '@/api/notifications';

export const settingsKeys = {
  profile: () => ['settings', 'profile'] as const,
  notifications: () => ['settings', 'notifications'] as const,
};

export function useProfile() {
  return useQuery({ queryKey: settingsKeys.profile(), queryFn: () => authApi.me() });
}

export function useUpdateProfile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { displayName?: string; timezone?: string }) =>
      authApi.updateProfile(input),
    onSuccess: (user) => {
      queryClient.setQueryData(settingsKeys.profile(), user);
    },
  });
}

export function useNotificationSettings() {
  return useQuery({
    queryKey: settingsKeys.notifications(),
    queryFn: () => notificationsApi.get(),
  });
}

export function useUpdateNotificationSettings() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { enabled?: boolean; email?: string; notifyAt?: string }) =>
      notificationsApi.update(input),
    onSuccess: (settings) => {
      queryClient.setQueryData(settingsKeys.notifications(), settings);
    },
  });
}

export function useSendTestMail() {
  return useMutation({
    mutationFn: () => notificationsApi.sendTest(),
  });
}
