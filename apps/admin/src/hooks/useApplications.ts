import { useState } from 'react';
import type { AdminApplication, AdminApplicationList, AdminApplicationQuery } from '@petlanka/types';
import { getApplication, getApplications } from '../services/api/applications';
import { useLoad, type Load } from './useLoad';

const loadPage = (key: string) => getApplications(JSON.parse(key) as AdminApplicationQuery);
// The part after `#` only forces a new read.
const loadOne = (key: string) => getApplication(key.slice(0, key.lastIndexOf('#')));

export const useApplicationList = (query: AdminApplicationQuery): Load<AdminApplicationList> =>
  useLoad(JSON.stringify(query), loadPage);

/** `data: null` means there is no such application (404). `replace` takes the response of an action. */
export function useAdminApplication(id: string) {
  const [version, setVersion] = useState(0);
  const [updated, setUpdated] = useState<AdminApplication | null>(null);
  const loaded = useLoad(`${id}#${version}`, loadOne);
  const result: Load<AdminApplication | null> =
    updated?.id === id ? { status: 'ready', data: updated } : loaded;

  const reload = () => {
    setUpdated(null);
    setVersion((v) => v + 1);
  };
  return { result, replace: setUpdated, reload };
}
