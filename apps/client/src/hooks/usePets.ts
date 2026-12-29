import type { Pet } from '@petlanka/types';
import { getPet, getPets } from '../services/api/pets';
import { useLoad, type Load } from './useLoad';

export const usePets = (): Load<Pet[]> => useLoad('pets', getPets);

/** `data: null` means there is no such pet (404). */
export const usePet = (id: string | undefined): Load<Pet | null> => useLoad(id ?? '', getPet);
