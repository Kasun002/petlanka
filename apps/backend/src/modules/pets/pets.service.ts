import { Injectable, NotFoundException } from '@nestjs/common';
import type { AdminPet, AdminPetQuery, PageQuery, PaginatedResponse, Pet } from '@petlanka/types';
import type { Prisma } from '../../../generated/prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { ADMIN_PET_SELECT, PET_SELECT, toAdminPet, toPet } from './pet.mapper';
import { statusWhere } from './pet-status';
import { containsText } from './contains-text';

const DEFAULT_LIMIT = 20;

function adminWhere({ search, species, status, district }: AdminPetQuery): Prisma.PetWhereInput {
  const contains = search ? containsText(search) : undefined;
  return {
    species,
    district,
    ...(status && statusWhere(status)),
    ...(contains && {
      OR: [
        { name: contains },
        { microchip: contains },
        { licenceNumber: contains },
        { owner: { fullName: contains } },
      ],
    }),
  };
}

@Injectable()
export class PetsService {
  constructor(private readonly prisma: PrismaService) {}

  async listOwn(ownerId: string, query: PageQuery): Promise<PaginatedResponse<Pet>> {
    const { page = 1, limit = DEFAULT_LIMIT } = query;
    const where = { ownerId };
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.pet.findMany({
        where,
        select: PET_SELECT,
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.pet.count({ where }),
    ]);
    return { data: rows.map(toPet), total, page, limit };
  }

  async getOwn(ownerId: string, id: string): Promise<Pet> {
    const row = await this.prisma.pet.findFirst({ where: { id, ownerId }, select: PET_SELECT });
    if (!row) throw new NotFoundException('Pet not found');
    return toPet(row);
  }

  async listAll(query: AdminPetQuery): Promise<PaginatedResponse<AdminPet>> {
    const { page = 1, limit = DEFAULT_LIMIT } = query;
    const where = adminWhere(query);
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.pet.findMany({
        where,
        select: ADMIN_PET_SELECT,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.pet.count({ where }),
    ]);
    return { data: rows.map(toAdminPet), total, page, limit };
  }

  async getAny(id: string): Promise<AdminPet> {
    const row = await this.prisma.pet.findFirst({ where: { id }, select: ADMIN_PET_SELECT });
    if (!row) throw new NotFoundException('Pet not found');
    return toAdminPet(row);
  }
}
