import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type {
  AdminAccount,
  AdminAccountQuery,
  CreateAdminAccountBody,
  CreatedAdminAccount,
  PaginatedResponse,
  UpdateAdminAccountBody,
} from '@petlanka/types';
import * as bcrypt from 'bcryptjs';
import { randomBytes } from 'crypto';
import type { Prisma } from '../../../generated/prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { OPEN_STATUSES } from '../applications/application-scope';
import { notifyUnassigned } from '../notifications/notify';
import { containsText } from '../pets/contains-text';
import { ADMIN_ACCOUNT_SELECT, toAdminAccount } from './admin-account.mapper';
import { lockAsSuperAdmin } from './super-admin-lock';

const DEFAULT_LIMIT = 20;
const BCRYPT_ROUNDS = 10;

type Tx = Prisma.TransactionClient;

/** Ends refresh tokens; access tokens end because tokenVersion is bumped with this. */
const revokeSessions = async (tx: Tx, adminId: string): Promise<void> => {
  await tx.refreshToken.updateMany({
    where: { adminId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
};

@Injectable()
export class AdminUsersService {
  constructor(private readonly prisma: PrismaService) {}

  async list(query: AdminAccountQuery): Promise<PaginatedResponse<AdminAccount>> {
    const { page = 1, limit = DEFAULT_LIMIT, role, district, status, search } = query;
    const words = search?.split(/\s+/).filter(Boolean) ?? [];
    const where: Prisma.AdminWhereInput = {
      role,
      district,
      ...(status && { isActive: status === 'ACTIVE' }),
      AND: words.map((word) => ({
        OR: ['firstName', 'lastName', 'email'].map((field) => ({ [field]: containsText(word) })),
      })),
    };
    const [rows, total] = await Promise.all([
      this.prisma.admin.findMany({
        where,
        select: ADMIN_ACCOUNT_SELECT,
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.admin.count({ where }),
    ]);
    return { data: rows.map(toAdminAccount), total, page, limit };
  }

  async create(actorId: string, body: CreateAdminAccountBody): Promise<CreatedAdminAccount> {
    const initialPassword = randomBytes(12).toString('base64url');
    const passwordHash = await bcrypt.hash(initialPassword, BCRYPT_ROUNDS);
    try {
      const row = await this.asSuperAdmin(actorId, (tx) =>
        tx.admin.create({ data: { ...body, passwordHash }, select: ADMIN_ACCOUNT_SELECT }),
      );
      return { user: toAdminAccount(row), initialPassword };
    } catch (error) {
      // email is the only unique column
      if ((error as { code?: string }).code === 'P2002') {
        throw new ConflictException('Email is already in use');
      }
      throw error;
    }
  }

  update(actorId: string, id: string, body: UpdateAdminAccountBody): Promise<AdminAccount> {
    return this.change(actorId, id, async (tx, current) => {
      const roleChanged = body.role !== undefined && body.role !== current.role;
      if (roleChanged && id === actorId) {
        throw new ForbiddenException('You cannot change your own role');
      }
      if (roleChanged) await revokeSessions(tx, id);
      return { ...body, ...(roleChanged && { tokenVersion: { increment: 1 } }) };
    });
  }

  setActive(actorId: string, id: string, isActive: boolean): Promise<AdminAccount> {
    return this.change(actorId, id, async (tx) => {
      if (isActive) return { isActive };
      if (id === actorId) throw new ForbiddenException('You cannot deactivate yourself');
      await revokeSessions(tx, id);
      return { isActive, tokenVersion: { increment: 1 } };
    });
  }

  private async change(
    actorId: string,
    id: string,
    prepare: (tx: Tx, current: { role: string }) => Promise<Prisma.AdminUpdateInput>,
  ): Promise<AdminAccount> {
    let freed: { id: string }[] = [];
    const row = await this.asSuperAdmin(actorId, async (tx) => {
      const current = await tx.admin.findUnique({ where: { id }, select: { role: true } });
      if (!current) throw new NotFoundException('User not found');
      const data = await prepare(tx, current);
      const updated = await tx.admin.update({ where: { id }, data, select: ADMIN_ACCOUNT_SELECT });
      // after the account row is locked, so a concurrent assignment has either landed or will fail
      if (data.isActive === false) {
        const open = { assigneeId: id, status: { in: OPEN_STATUSES } };
        freed = (await tx.application.findMany({ where: open, select: { id: true } })) ?? [];
        await tx.application.updateMany({
          where: open,
          data: { assigneeId: null },
        });
      }
      return updated;
    });
    await notifyUnassigned(
      this.prisma,
      freed.map((application) => application.id),
    );
    return toAdminAccount(row);
  }

  private asSuperAdmin<T>(actorId: string, write: (tx: Tx) => Promise<T>): Promise<T> {
    return this.prisma.$transaction(async (tx) => {
      await lockAsSuperAdmin(tx, actorId);
      return write(tx);
    });
  }
}
