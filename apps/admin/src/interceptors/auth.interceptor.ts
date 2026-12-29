import { isAxiosError } from 'axios';
import apiClient from '../services/api/client';
import { refreshTokens } from '../services/api/auth';

/** Fired when the refresh token is rejected: the session is over. */
export const AUTH_EXPIRED_EVENT = 'auth:expired';

let refreshing: Promise<string> | null = null;

// Refresh rotates the token, so only one caller may use it: the promise covers this tab, the lock other tabs.
const withLock = async (fn: () => Promise<string>): Promise<string> =>
  navigator.locks ? await navigator.locks.request('auth-refresh', fn) : fn();

async function renew(sentAuth: unknown): Promise<string> {
  const access = localStorage.getItem('accessToken');
  // Already renewed (by another tab, or before this 401 arrived).
  if (access && sentAuth !== `Bearer ${access}`) return access;
  try {
    const stored = localStorage.getItem('refreshToken');
    if (!stored) throw new Error('No refresh token');
    const tokens = await refreshTokens(stored);
    localStorage.setItem('accessToken', tokens.accessToken);
    localStorage.setItem('refreshToken', tokens.refreshToken);
    return tokens.accessToken;
  } catch (error) {
    // A network error or 5xx keeps the session, so a later request can try again.
    if (!isAxiosError(error) || error.response?.status === 401) {
      window.dispatchEvent(new Event(AUTH_EXPIRED_EVENT));
    }
    throw error;
  }
}

export function setupInterceptors(): void {
  apiClient.interceptors.request.use((config) => {
    const token = localStorage.getItem('accessToken');
    if (token) config.headers.Authorization = `Bearer ${token}`;
    return config;
  });

  apiClient.interceptors.response.use(
    (r) => r,
    async (error: unknown) => {
      if (!isAxiosError(error) || error.response?.status !== 401) return Promise.reject(error);
      const original = error.config as (typeof error.config & { _retry?: boolean }) | undefined;
      // A 401 from refresh or login is the answer itself; retrying refresh would await its own promise.
      if (!original || original._retry || /\/auth\/(refresh|login)/.test(original.url ?? '')) {
        return Promise.reject(error);
      }
      original._retry = true;

      refreshing ??= withLock(() => renew(original.headers.Authorization)).finally(() => {
        refreshing = null;
      });
      await refreshing;
      return apiClient.request(original);
    },
  );
}
