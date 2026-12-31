import { Logger } from '@nestjs/common';
import { ASSIGN_ROLES } from '@petlanka/types';
import type { AssignApplicationsBody, NotificationType, RoleName } from '@petlanka/types';
import { randomUUID } from 'node:crypto';
import type { Prisma } from '../../../generated/prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

type Event = Omit<Prisma.NotificationCreateManyInput, 'dedupeKey' | 'userId' | 'adminId'>;
type Recipient = { userId: string } | { adminId: string };
interface Subject {
  id: string;
  ownerId: string;
  petId: string;
}

const logger = new Logger('Notifications');

/** One row per recipient; `eventKey` tells apart two events of one type about one subject. */
export function row(
  to: Recipient,
  event: Event,
  eventKey = '',
): Prisma.NotificationCreateManyInput {
  const subject = event.applicationId ?? event.petId;
  const recipient = 'userId' in to ? to.userId : to.adminId;
  const dedupeKey = [event.type, subject, eventKey, recipient].filter(Boolean).join(':');
  return { ...to, ...event, dedupeKey };
}

/**
 * Stores the rows, skipping ones already stored. Runs after the triggering action has committed
 * and never throws: a lost notification must not turn a successful action into an error.
 */
export async function deliver(
  prisma: PrismaService,
  build: () => Promise<Prisma.NotificationCreateManyInput[]>,
): Promise<void> {
  try {
    const data = await build();
    if (data.length) await prisma.notification.createMany({ data, skipDuplicates: true });
  } catch (error) {
    logger.error('Could not store notifications', error instanceof Error ? error.stack : error);
  }
}

const subjects = (prisma: PrismaService, ids: string[]): Promise<Subject[]> =>
  prisma.application.findMany({
    where: { id: { in: ids } },
    select: { id: true, ownerId: true, petId: true },
  });

const assigners = (prisma: PrismaService): Promise<{ id: string }[]> =>
  prisma.admin.findMany({
    where: { isActive: true, role: { in: [...ASSIGN_ROLES] as RoleName[] } },
    select: { id: true },
  });

const about = (type: NotificationType, { id, petId }: Subject): Event => ({
  type,
  applicationId: id,
  petId,
});

export const notifySubmitted = (prisma: PrismaService, applicationId: string): Promise<void> =>
  deliver(prisma, async () => {
    const [[found], admins] = await Promise.all([
      subjects(prisma, [applicationId]),
      assigners(prisma),
    ]);
    if (!found) return [];
    const event = about('APPLICATION_SUBMITTED', found);
    return [
      row({ userId: found.ownerId }, event),
      ...admins.map(({ id }) => row({ adminId: id }, event)),
    ];
  });

export const notifyOwner = (
  prisma: PrismaService,
  applicationId: string,
  type: NotificationType,
  eventKey?: string,
): Promise<void> =>
  deliver(prisma, async () => {
    const found = await subjects(prisma, [applicationId]);
    return found.map((s) => row({ userId: s.ownerId }, about(type, s), eventKey));
  });

/** Those closed for lack of an answer at exactly `closedAt`. */
export const notifyClosed = (prisma: PrismaService, closedAt: Date): Promise<void> =>
  deliver(prisma, async () => {
    const closed = await prisma.application.findMany({
      where: { status: 'CLOSED', decidedAt: closedAt },
      select: { id: true, ownerId: true, petId: true },
    });
    return closed.map((s) => row({ userId: s.ownerId }, about('APPLICATION_CLOSED', s)));
  });

/** Skips self-assignment and "reassigning" to the current assignee. */
export const notifyAssigned = (
  prisma: PrismaService,
  actorId: string,
  items: AssignApplicationsBody['assignments'],
): Promise<void> =>
  deliver(prisma, async () => {
    const changed = items.filter(
      (i) => i.assigneeId !== actorId && i.assigneeId !== i.previousAssigneeId,
    );
    if (!changed.length) return [];
    const found = await subjects(
      prisma,
      changed.map((i) => i.applicationId),
    );
    return changed.flatMap((item) =>
      found
        .filter((s) => s.id === item.applicationId)
        .map((s) =>
          // every successful reassignment is a new event
          row({ adminId: item.assigneeId }, about('APPLICATION_ASSIGNED', s), randomUUID()),
        ),
    );
  });

export const notifyUnassigned = (prisma: PrismaService, ids: string[]): Promise<void> =>
  deliver(prisma, async () => {
    if (!ids.length) return [];
    const [found, admins] = await Promise.all([subjects(prisma, ids), assigners(prisma)]);
    const eventKey = randomUUID();
    return found.flatMap((s) =>
      admins.map(({ id }) => row({ adminId: id }, about('ASSIGNMENT_NEEDED', s), eventKey)),
    );
  });
