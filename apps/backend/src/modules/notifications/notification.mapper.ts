import type { AppNotification } from '@petlanka/types';
import type { Prisma } from '../../../generated/prisma/client';
import { yearNumber } from '../applications/application.mapper';

export const NOTIFICATION_SELECT = {
  id: true,
  type: true,
  createdAt: true,
  readAt: true,
  application: { select: { id: true, seq: true, createdAt: true } },
  pet: { select: { id: true, name: true, licenceExpiresAt: true } },
} satisfies Prisma.NotificationSelect;

type NotificationRow = Prisma.NotificationGetPayload<{ select: typeof NOTIFICATION_SELECT }>;

export function toNotification(row: NotificationRow): AppNotification {
  const { id, type, createdAt, readAt, application, pet } = row;
  const expiry = type === 'LICENCE_EXPIRING' ? pet.licenceExpiresAt : null;
  return {
    id,
    type,
    createdAt: createdAt.toISOString(),
    read: readAt !== null,
    application: application && {
      id: application.id,
      number: yearNumber('PL-APP', application.createdAt, application.seq),
    },
    pet: { id: pet.id, name: pet.name },
    expiresAt: expiry?.toISOString().slice(0, 10) ?? null,
  };
}
