import type { AppSettings, UpdateSettingsBody } from '@petlanka/types';
import api from './client';

export const getSettings = () => api.get<AppSettings>('/v1/admin/settings').then((r) => r.data);

export const saveSettings = (body: UpdateSettingsBody) =>
  api.put<AppSettings>('/v1/admin/settings', body).then((r) => r.data);
