import { ForbiddenException } from '@nestjs/common';
import type { Prisma } from '../../../generated/prisma/client';

/**
 * Every account write starts here. Locking the active Super Admins makes writes queue up, and a
 * caller demoted or deactivated by the one before is refused. As nobody can demote or deactivate
 * themselves, the caller remains, so there is always an active Super Admin.
 * FOR NO KEY UPDATE, so that recording who decided an application is not blocked.
 */
export async function lockAsSuperAdmin(
  tx: Prisma.TransactionClient,
  actorId: string,
): Promise<void> {
  const rows = await tx.$queryRaw<{ id: string }[]>`
    SELECT "id" FROM "Admin" WHERE "role" = 'SUPER_ADMIN' AND "isActive"
    ORDER BY "id" FOR NO KEY UPDATE`;
  if (!rows.some((row) => row.id === actorId)) {
    throw new ForbiddenException('You are no longer an active Super Admin');
  }
}
