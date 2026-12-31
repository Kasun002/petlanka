import { Injectable, NotFoundException } from '@nestjs/common';
import { ASSIGN_ROLES } from '@petlanka/types';
import type { AuthenticatedUser, NotificationList, PageQuery } from '@petlanka/types';
import type { Prisma } from '../../../generated/prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { closeOverdue } from '../applications/application-expiry';
import { syncExpiring } from './expiring';
import { NOTIFICATION_SELECT, toNotification } from './notification.mapper';

const DEFAULT_LIMIT = 20;

/** Only the caller's own; a reviewer also loses those about applications no longer theirs. */
function ownWhere({ id, type, role }: AuthenticatedUser): Prisma.NotificationWhereInput {
  if (type === 'client') return { userId: id };
  if (role && ASSIGN_ROLES.includes(role)) return { adminId: id };
  return { adminId: id, OR: [{ applicationId: null }, { application: { assigneeId: id } }] };
}

@Injectable()
export class NotificationsService {
  constructor(private readonly prisma: PrismaService) {}

  /** There is no scheduler: closed requests and expiring licences are noticed here. */
  async list(
    user: AuthenticatedUser,
    { page = 1, limit = DEFAULT_LIMIT }: PageQuery,
  ): Promise<NotificationList> {
    await closeOverdue(this.prisma);
    await syncExpiring(this.prisma, user);
    const where = ownWhere(user);
    const [rows, total, unread] = await Promise.all([
      this.prisma.notification.findMany({
        where,
        select: NOTIFICATION_SELECT,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.notification.count({ where }),
      this.prisma.notification.count({ where: { ...where, readAt: null } }),
    ]);
    return { data: rows.map(toNotification), total, unread, page, limit };
  }

  async markRead(user: AuthenticatedUser, id: string): Promise<void> {
    const where = { ...ownWhere(user), id };
    const { count } = await this.prisma.notification.updateMany({
      where: { ...where, readAt: null },
      data: { readAt: new Date() },
    });
    if (count) return;
    const found = await this.prisma.notification.findFirst({ where, select: { id: true } });
    if (!found) throw new NotFoundException('Notification not found');
  }

  async markAllRead(user: AuthenticatedUser): Promise<void> {
    await this.prisma.notification.updateMany({
      where: { ...ownWhere(user), readAt: null },
      data: { readAt: new Date() },
    });
  }
}
