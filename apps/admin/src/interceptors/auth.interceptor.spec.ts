import { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import apiClient from '../services/api/client';
import { logout } from '../services/api/auth';
import { AUTH_EXPIRED_EVENT, setupInterceptors } from './auth.interceptor';

// Fake backend with rotating refresh tokens: each one works once.
let valid = { access: 'a1', refresh: 'r1' };
let refreshCalls = 0;
let loggedOutWith = '';

const adapter = async (config: InternalAxiosRequestConfig) => {
  const reply = (status: number, data: unknown = {}) => {
    const response = { status, data, config, headers: {}, statusText: '' };
    if (status < 400) return response;
    throw new AxiosError('x', String(status), config, null, response);
  };
  const body = config.data ? (JSON.parse(config.data as string) as { refreshToken: string }) : null;
  if (config.url?.endsWith('/refresh')) {
    refreshCalls += 1;
    if (body?.refreshToken !== valid.refresh) return reply(401);
    valid = { access: 'a2', refresh: 'r2' };
    return reply(200, { accessToken: 'a2', refreshToken: 'r2' });
  }
  if (config.headers.Authorization !== `Bearer ${valid.access}`) return reply(401);
  if (config.url?.endsWith('/logout')) loggedOutWith = body?.refreshToken ?? '';
  return reply(200, config.url);
};

const expired = vi.fn();

beforeAll(() => {
  apiClient.defaults.adapter = adapter;
  setupInterceptors();
  window.addEventListener(AUTH_EXPIRED_EVENT, expired);
});

beforeEach(() => {
  valid = { access: 'a-new', refresh: 'r1' };
  refreshCalls = 0;
  localStorage.setItem('accessToken', 'a-old');
  localStorage.setItem('refreshToken', 'r1');
  expired.mockClear();
});

it('refreshes once for concurrent 401s and retries them all', async () => {
  const results = await Promise.all([apiClient.get('/x'), apiClient.get('/y'), apiClient.get('/z')]);
  expect(results.map((r) => r.data)).toEqual(['/x', '/y', '/z']);
  expect(refreshCalls).toBe(1);
});

it('revokes the rotated token when logout needs a refresh first', async () => {
  await logout();
  expect(loggedOutWith).toBe('r2');
});

it('ends the session when refresh is rejected, then works again after a new login', async () => {
  localStorage.setItem('refreshToken', 'revoked');
  await expect(apiClient.get('/x')).rejects.toThrow();
  expect(expired).toHaveBeenCalledTimes(1);

  localStorage.setItem('refreshToken', 'r1');
  await expect(apiClient.get('/x')).resolves.toMatchObject({ data: '/x' });
});
