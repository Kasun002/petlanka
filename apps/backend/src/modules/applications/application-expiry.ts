import type { PrismaService } from '../../prisma/prisma.service';

/**
 * Closes information requests nobody answered in time. Run before applications are read or decided,
 * so no scheduler is needed.
 * ponytail: a row nobody touches stays INFO_REQUIRED in the database; add a cron job when something
 * must happen at the deadline itself (a notification, a report).
 */
export async function closeOverdue(prisma: PrismaService): Promise<void> {
  const now = new Date();
  await prisma.application.updateMany({
    where: { status: 'INFO_REQUIRED', respondBy: { lt: now } },
    data: { status: 'CLOSED', respondBy: null, decidedAt: now },
  });
}
