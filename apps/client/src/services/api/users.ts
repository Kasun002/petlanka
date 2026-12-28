import type { UserProfileDto } from '@petlanka/types';
import api from './client';

export const getMe = () =>
  api.get<UserProfileDto>('/v1/client/users/me').then((r) => r.data);

export const updateMe = (body: Partial<Omit<UserProfileDto, 'id' | 'email' | 'phone'>>) =>
  api.patch<UserProfileDto>('/v1/client/users/me', body).then((r) => r.data);
