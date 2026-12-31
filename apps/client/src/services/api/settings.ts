import type { AppSettings } from '@petlanka/types';
import api from './client';

export const getSettings = () => api.get<AppSettings>('/v1/client/settings').then((r) => r.data);
