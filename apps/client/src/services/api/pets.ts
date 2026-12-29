import type { PaginatedResponse, Pet } from '@petlanka/types';
import api from './client';
import { nullIfNotFound } from './errors';

// ponytail: one page of the API maximum; page the list when a client can own more than 50 pets.
export const getPets = () =>
  api.get<PaginatedResponse<Pet>>('/v1/client/pets', { params: { limit: 50 } }).then((r) => r.data.data);

export const getPet = (id: string) =>
  api.get<Pet>(`/v1/client/pets/${encodeURIComponent(id)}`).then((r) => r.data, nullIfNotFound);
