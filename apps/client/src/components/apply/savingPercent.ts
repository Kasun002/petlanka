import type { LicenceFees } from '@petlanka/types';

/** What three years save against three one-year licences; 0 when they save nothing. */
export const savingPercent = (fees: LicenceFees, sterilised: boolean): number => {
  const key = sterilised ? 'sterilised' : 'unsterilised';
  return Math.max(0, Math.round((1 - fees.THREE_YEAR[key] / (3 * fees.ONE_YEAR[key])) * 100));
};
