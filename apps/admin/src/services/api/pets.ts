import type { AdminPet, AdminPetQuery, PaginatedResponse } from '@petlanka/types';
import api from './client';
import { nullIfNotFound } from './errors';

export const getPets = (params: AdminPetQuery) =>
  api.get<PaginatedResponse<AdminPet>>('/v1/admin/pets', { params }).then((r) => r.data);

export const getPet = (id: string) =>
  api.get<AdminPet>(`/v1/admin/pets/${encodeURIComponent(id)}`).then((r) => r.data, nullIfNotFound);
