import type { AdminAccount, RoleName } from '@petlanka/types';
import type { Prisma } from '../../../generated/prisma/client';

// an allow list: passwordHash and tokenVersion never leave the service
export const ADMIN_ACCOUNT_SELECT = {
  id: true,
  email: true,
  firstName: true,
  lastName: true,
  role: true,
  district: true,
  isActive: true,
  lastActiveAt: true,
  createdAt: true,
} satisfies Prisma.AdminSelect;

type Row = Prisma.AdminGetPayload<{ select: typeof ADMIN_ACCOUNT_SELECT }>;

export function toAdminAccount(row: Row): AdminAccount {
  return {
    ...row,
    role: row.role as RoleName,
    lastActiveAt: row.lastActiveAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
  };
}
