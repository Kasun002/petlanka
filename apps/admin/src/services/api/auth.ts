import type { AdminLoginResponse, AuthTokens } from '@petlanka/types';
import api from './client';

export const adminLogin = (body: { email: string; password: string }) =>
  api.post<AdminLoginResponse>('/v1/admin/auth/login', body).then((r) => r.data);

export const refreshTokens = (refreshToken: string) =>
  api.post<AuthTokens>('/v1/admin/auth/refresh', { refreshToken }).then((r) => r.data);

// The token is read when the request is sent: if a 401 forces a refresh first, the retry revokes the new one.
export const logout = () =>
  api.post('/v1/admin/auth/logout', undefined, {
    headers: { 'Content-Type': 'application/json' },
    transformRequest: () => JSON.stringify({ refreshToken: localStorage.getItem('refreshToken') }),
  });
