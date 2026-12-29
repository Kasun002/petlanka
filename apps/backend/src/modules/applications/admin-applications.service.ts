import { Injectable, NotFoundException } from '@nestjs/common';
import { APPLICATION_STATUSES } from '@petlanka/types';
import type {
  AdminApplication,
  AdminApplicationList,
  AdminApplicationQuery,
  ApplicationStatus,
  AuthenticatedUser,
} from '@petlanka/types';
import type { Prisma } from '../../../generated/prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { containsText } from '../pets/contains-text';
import { ADMIN_APPLICATION_SELECT, toAdminApplication, toAssignee } from './admin-application.mapper';
import { closeOverdue } from './application-expiry';
import { OPEN_STATUSES, scopeFor } from './application-scope';
import { yearNumber } from './application.mapper';
import { DocumentStorage } from './document-storage';

const DEFAULT_LIMIT = 20;
// "PL-APP-2026-00012", or just "12"
const NUMBER = /^(?:PL-APP-(?:\d{4}-)?)?(\d{1,9})$/i;

function searchWhere(search: string): Prisma.ApplicationWhereInput[] {
  const contains = containsText(search);
  const seq = NUMBER.exec(search)?.[1];
  return [
    { owner: { fullName: contains } },
    { owner: { nic: contains } },
    { pet: { name: contains } },
    { pet: { microchip: contains } },
    ...(seq ? [{ seq: Number(seq) }] : []),
  ];
}

const LIST_SELECT = {
  id: true,
  seq: true,
  status: true,
  licenceType: true,
  createdAt: true,
  assignee: { select: { id: true, firstName: true, lastName: true } },
  owner: { select: { fullName: true } },
  pet: { select: { id: true, name: true, species: true, district: true } },
} satisfies Prisma.ApplicationSelect;

@Injectable()
export class AdminApplicationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: DocumentStorage,
  ) {}

  async list(
    query: AdminApplicationQuery,
    admin: AuthenticatedUser,
  ): Promise<AdminApplicationList> {
    const { page = 1, limit = DEFAULT_LIMIT, status, district, search, assignee } = query;
    const unassigned = assignee === 'unassigned';
    const scope = scopeFor(admin);
    await closeOverdue(this.prisma);
    const base: Prisma.ApplicationWhereInput = {
      ...(district && { pet: { district } }),
      ...(search && { OR: searchWhere(search) }),
      ...(assignee && { assigneeId: unassigned ? null : assignee }),
      // AND, so that a reviewer filtering by someone else still gets only their own
      ...(scope.assigneeId && { AND: [scope] }),
    };
    const open = unassigned ? { in: OPEN_STATUSES } : undefined;
    const where = { ...base, status: status ?? open };
    const [rows, total, groups] = await Promise.all([
      this.prisma.application.findMany({
        where,
        select: LIST_SELECT,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.application.count({ where }),
      this.prisma.application.groupBy({ by: ['status'], where: base, _count: { _all: true } }),
    ]);
    const counts = Object.fromEntries(
      APPLICATION_STATUSES.map((s) => [s, groups.find((g) => g.status === s)?._count._all ?? 0]),
    ) as Record<ApplicationStatus, number>;
    const data = rows.map(({ seq, createdAt, owner, pet: { district, ...pet }, ...row }) => ({
      ...row,
      assignee: toAssignee(row.assignee),
      pet,
      district,
      applicantName: owner.fullName,
      number: yearNumber('PL-APP', createdAt, seq),
      submittedAt: createdAt.toISOString(),
    }));
    return { data, total, page, limit, counts };
  }

  async get(id: string, admin: AuthenticatedUser): Promise<AdminApplication> {
    await closeOverdue(this.prisma);
    const row = await this.prisma.application.findFirst({
      where: { id, ...scopeFor(admin) },
      select: ADMIN_APPLICATION_SELECT,
    });
    if (!row) throw new NotFoundException('Application not found');
    return toAdminApplication(row);
  }

  async getDocument(
    applicationId: string,
    id: string,
    admin: AuthenticatedUser,
  ): Promise<{ data: Buffer; mimeType: string; fileName: string }> {
    const scope = scopeFor(admin);
    const row = await this.prisma.applicationDocument.findFirst({
      where: { id, applicationId, ...(scope.assigneeId && { application: scope }) },
      select: { storedName: true, mimeType: true },
    });
    if (!row) throw new NotFoundException('Document not found');
    const data = await this.storage.read(row.storedName);
    return { data, mimeType: row.mimeType, fileName: row.storedName };
  }
}
