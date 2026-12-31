import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type {
  AssignApplicationsBody,
  AssignApplicationsResponse,
  Reviewer,
  RoleName,
} from '@petlanka/types';
import type { Prisma } from '../../../generated/prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { closeOverdue } from './application-expiry';
import { OPEN_STATUSES } from './application-scope';
import { notifyAssigned } from '../notifications/notify';

type Item = AssignApplicationsBody['assignments'][number];

@Injectable()
export class AssignmentService {
  constructor(private readonly prisma: PrismaService) {}

  async reviewers(): Promise<Reviewer[]> {
    await closeOverdue(this.prisma);
    const [admins, groups] = await Promise.all([
      this.prisma.admin.findMany({
        where: { isActive: true },
        select: { id: true, firstName: true, lastName: true, role: true, district: true },
        orderBy: [{ firstName: 'asc' }, { id: 'asc' }],
        // ponytail: staff fit in one page; paginate if there are ever more than 200
        take: 200,
      }),
      this.prisma.application.groupBy({
        by: ['assigneeId'],
        where: { assigneeId: { not: null }, status: { in: OPEN_STATUSES } },
        _count: { _all: true },
      }),
    ]);
    return admins.map(({ id, firstName, lastName, role, district }) => ({
      id,
      name: `${firstName} ${lastName}`,
      role: role as RoleName,
      district,
      activeCount: groups.find((group) => group.assigneeId === id)?._count._all ?? 0,
    }));
  }

  /** All or nothing. */
  async assign(
    { assignments }: AssignApplicationsBody,
    actorId: string,
  ): Promise<AssignApplicationsResponse> {
    await closeOverdue(this.prisma);
    // a fixed order, so two batches cannot deadlock on each other's rows
    const items = [...assignments].sort((a, b) => a.applicationId.localeCompare(b.applicationId));
    await this.prisma.$transaction(async (tx) => {
      await this.lockAssignees(tx, [...new Set(items.map((item) => item.assigneeId))]);
      // ponytail: one update per item, at most ASSIGN_BATCH_MAX
      for (const item of items) await this.assignOne(tx, item);
    });
    await notifyAssigned(this.prisma, actorId, items);
    return { assigned: items.length };
  }

  /** Held until commit, so an assignee cannot be deactivated halfway through. */
  private async lockAssignees(tx: Prisma.TransactionClient, ids: string[]): Promise<void> {
    const active = await tx.$queryRaw<{ id: string }[]>`
      SELECT "id" FROM "Admin" WHERE "id" = ANY(${ids}) AND "isActive" ORDER BY "id" FOR SHARE`;
    if (active.length !== ids.length) {
      throw new BadRequestException('Assignee is not an active admin');
    }
  }

  private async assignOne(tx: Prisma.TransactionClient, item: Item): Promise<void> {
    const { applicationId: id, assigneeId, previousAssigneeId } = item;
    const { count } = await tx.application.updateMany({
      where: { id, assigneeId: previousAssigneeId, status: { in: OPEN_STATUSES } },
      data: { assigneeId },
    });
    if (count) return;
    const found = await tx.application.findFirst({ where: { id }, select: { id: true } });
    if (!found) throw new NotFoundException('Application not found');
    throw new ConflictException('The application or its assignment changed, reload and try again');
  }
}
