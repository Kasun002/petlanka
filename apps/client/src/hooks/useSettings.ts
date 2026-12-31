import type { AppSettings } from '@petlanka/types';
import { getSettings } from '../services/api/settings';
import { useLoad, type Load } from './useLoad';

// An empty key means signed out: nothing is requested.
const load = (key: string) => (key ? getSettings() : new Promise<AppSettings>(() => {}));

/** Raise `version` to read the settings again. */
export const useSettings = (enabled = true, version = 0): Load<AppSettings> =>
  useLoad(enabled ? `settings:${version}` : '', load);
