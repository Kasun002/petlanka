import { useState } from 'react';
import type { AdminAccountQuery } from '@petlanka/types';
import { getAccounts } from '../services/api/adminUsers';
import { useLoad } from './useLoad';

// `version` only forces a new read.
const load = (key: string) => getAccounts((JSON.parse(key) as { query: AdminAccountQuery }).query);

export function useAccounts(query: AdminAccountQuery) {
  const [version, setVersion] = useState(0);
  const result = useLoad(JSON.stringify({ query, version }), load);
  return { result, reload: () => setVersion((v) => v + 1) };
}
