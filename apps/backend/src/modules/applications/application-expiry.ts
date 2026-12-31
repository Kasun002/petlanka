import type { PrismaService } from '../../prisma/prisma.service';
import { notifyClosed } from '../notifications/notify';

/**
 * Closes information requests nobody answered in time. Run before applications are read or decided,
 * so no scheduler is needed.
 * ponytail: a row nobody touches stays INFO_REQUIRED in the database; add a cron job when something
 * must happen at the deadline itself.
 */
export async function closeOverdue(prisma: PrismaService): Promise<void> {
  const now = new Date();
  const closed = await prisma.application.updateMany({
    where: { status: 'INFO_REQUIRED', respondBy: { lt: now } },
    data: { status: 'CLOSED', respondBy: null, decidedAt: now },
  });
  // `decidedAt: now` picks out the rows this call closed
  if (closed?.count) await notifyClosed(prisma, now);
}
