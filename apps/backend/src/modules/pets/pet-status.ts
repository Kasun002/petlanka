import type { PetStatus } from '@petlanka/types';

const DAY_MS = 24 * 60 * 60 * 1000;
const EXPIRING_DAYS = 30;
export const SRI_LANKA_OFFSET_MS = 330 * 60 * 1000;

/** Today's date in Sri Lanka at UTC midnight, which is how Prisma reads `@db.Date` columns. */
export const today = (now = new Date()): Date =>
  new Date(new Date(now.getTime() + SRI_LANKA_OFFSET_MS).toISOString().slice(0, 10));

const expiringLimit = (now: Date): Date => new Date(now.getTime() + EXPIRING_DAYS * DAY_MS);

export function petStatus(expiresAt: Date | null, now: Date = today()): PetStatus {
  if (!expiresAt) return 'PENDING';
  if (expiresAt < now) return 'EXPIRED';
  return expiresAt <= expiringLimit(now) ? 'EXPIRES' : 'ACTIVE';
}

type ExpiryFilter = { licenceExpiresAt: null | { lt?: Date; gte?: Date; lte?: Date; gt?: Date } };

/** The same boundaries as `petStatus`, as a query condition. */
export function statusWhere(status: PetStatus, now: Date = today()): ExpiryFilter {
  const limit = expiringLimit(now);
  const filters: Record<PetStatus, ExpiryFilter['licenceExpiresAt']> = {
    PENDING: null,
    EXPIRED: { lt: now },
    EXPIRES: { gte: now, lte: limit },
    ACTIVE: { gt: limit },
  };
  return { licenceExpiresAt: filters[status] };
}
