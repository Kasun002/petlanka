import { Injectable } from '@nestjs/common';
import type { AdminOwner, AdminOwnerQuery, PaginatedResponse } from '@petlanka/types';
import type { Prisma } from '../../../generated/prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { containsText } from '../pets/contains-text';

const DEFAULT_LIMIT = 20;

const OWNER_SELECT = {
  id: true,
  fullName: true,
  nic: true,
  phone: true,
  email: true,
  district: true,
  isActive: true,
  createdAt: true,
  _count: { select: { pets: true } },
} satisfies Prisma.UserSelect;

function ownerWhere({ search, district, status }: AdminOwnerQuery): Prisma.UserWhereInput {
  const contains = search ? containsText(search) : undefined;
  return {
    // unfinished sign-ups are not owners
    isVerified: true,
    district,
    ...(status && { isActive: status === 'ACTIVE' }),
    ...(contains && {
      OR: [{ fullName: contains }, { nic: contains }, { email: contains }, { phone: contains }],
    }),
  };
}

@Injectable()
export class OwnersService {
  constructor(private readonly prisma: PrismaService) {}

  async list(query: AdminOwnerQuery): Promise<PaginatedResponse<AdminOwner>> {
    const { page = 1, limit = DEFAULT_LIMIT } = query;
    const where = ownerWhere(query);
    const [rows, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        select: OWNER_SELECT,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.user.count({ where }),
    ]);
    const data = rows.map(({ _count, createdAt, ...row }) => ({
      ...row,
      petCount: _count.pets,
      registeredAt: createdAt.toISOString(),
    }));
    return { data, total, page, limit };
  }
}
