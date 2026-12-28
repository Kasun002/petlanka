import type { PetSummaryDto, PetDetailDto } from '@petlanka/types';
import api from './client';

export const listPets = () =>
  api.get<PetSummaryDto[]>('/v1/client/pets').then((r) => r.data);

export const getPet = (id: string) =>
  api.get<PetDetailDto>(`/v1/client/pets/${id}`).then((r) => r.data);
