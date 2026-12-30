import { SRI_LANKA_OFFSET_MS } from '../pets/pet-status';

// Instants at which Asia/Colombo calendar periods start, for comparing with stored UTC timestamps.

const local = (now: Date): Date => new Date(now.getTime() + SRI_LANKA_OFFSET_MS);
const instant = (year: number, month: number): Date =>
  new Date(Date.UTC(year, month, 1) - SRI_LANKA_OFFSET_MS);

/** Start of the month `offset` months from the one `now` is in. */
export function monthStart(now: Date, offset = 0): Date {
  const date = local(now);
  return instant(date.getUTCFullYear(), date.getUTCMonth() + offset);
}

export const yearStart = (now: Date, offset = 0): Date =>
  instant(local(now).getUTCFullYear() + offset, 0);

/** `YYYY-MM` of a month start. */
export const monthKey = (start: Date): string => local(start).toISOString().slice(0, 7);
