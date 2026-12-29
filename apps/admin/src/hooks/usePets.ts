import type { AdminPet, AdminPetQuery, PaginatedResponse } from '@petlanka/types';
import { getPet, getPets } from '../services/api/pets';
import { useLoad, type Load } from './useLoad';

const loadPage = (key: string) => getPets(JSON.parse(key) as AdminPetQuery);

export const useAdminPets = (query: AdminPetQuery): Load<PaginatedResponse<AdminPet>> =>
  useLoad(JSON.stringify(query), loadPage);

/** `data: null` means there is no such pet (404). */
export const useAdminPet = (id: string | undefined): Load<AdminPet | null> => useLoad(id ?? '', getPet);
