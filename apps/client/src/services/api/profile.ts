import type { ClientProfile, UpdateClientProfileRequest } from '@petlanka/types';
import api from './client';

export const getProfile = () => api.get<ClientProfile>('/v1/client/me').then((r) => r.data);

export const updateProfile = (body: UpdateClientProfileRequest) =>
  api.patch<ClientProfile>('/v1/client/me', body).then((r) => r.data);
