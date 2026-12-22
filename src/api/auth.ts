import type { SignUpResponse, TokenPair, User } from './types';

import { request } from '@/lib/api-client';

export interface SignUpInput {
  email: string;
  password: string;
  displayName: string;
  timezone?: string;
}

export interface SignInInput {
  email: string;
  password: string;
}

export interface UpdateProfileInput {
  displayName?: string;
  timezone?: string;
}

export const authApi = {
  signUp(input: SignUpInput): Promise<SignUpResponse> {
    return request<SignUpResponse>('/auth/sign-up', {
      method: 'POST',
      body: input,
      anonymous: true,
    });
  },

  signIn(input: SignInInput): Promise<TokenPair> {
    return request<TokenPair>('/auth/token', {
      method: 'POST',
      body: input,
      anonymous: true,
    });
  },

  /** Signs this device out. The refresh token is single-use, so it is spent. */
  revoke(refreshToken: string): Promise<void> {
    return request<void>('/auth/token/revoke', {
      method: 'POST',
      body: { refreshToken },
      anonymous: true,
    });
  },

  me(): Promise<User> {
    return request<User>('/me');
  },

  updateProfile(input: UpdateProfileInput): Promise<User> {
    return request<User>('/me', { method: 'PATCH', body: input });
  },
};
