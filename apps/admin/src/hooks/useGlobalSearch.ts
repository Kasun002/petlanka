import { useEffect, useState } from 'react';
import type { AdminApplicationListItem, AdminOwner, AdminPet } from '@petlanka/types';
import { getApplications } from '../services/api/applications';
import { getOwners } from '../services/api/insights';
import { getPets } from '../services/api/pets';
import { useLoad, type Load } from './useLoad';

const DEBOUNCE_MS = 250;
const limit = 5;

export interface SearchMatches {
  applications: AdminApplicationListItem[];
  pets: AdminPet[];
  owners: AdminOwner[];
}

const load = async (key: string): Promise<SearchMatches> => {
  const { search, withOwners } = JSON.parse(key) as { search: string; withOwners: boolean };
  if (!search) return { applications: [], pets: [], owners: [] };
  const query = { search, limit };
  const [applications, pets, owners] = await Promise.all([
    getApplications(query),
    getPets(query),
    withOwners ? getOwners(query) : null,
  ]);
  return { applications: applications.data, pets: pets.data, owners: owners?.data ?? [] };
};

/** `term` is trimmed. Loading until the debounced term has caught up and been answered. */
export function useGlobalSearch(term: string, withOwners: boolean): Load<SearchMatches> {
  const [search, setSearch] = useState('');
  useEffect(() => {
    const timer = setTimeout(() => setSearch(term), DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [term]);
  const result = useLoad(JSON.stringify({ search, withOwners }), load);
  return search === term ? result : { status: 'loading' };
}
