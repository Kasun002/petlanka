import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
import type { PetDetailDto, PetSummaryDto } from '@petlanka/types';

const PET_SUMMARY_SELECT = {
  id: true,
  name: true,
  species: true,
  breed: true,
  dob: true,
  microchip: true,
  status: true,
  licenceNumber: true,
  licenceIssuedAt: true,
  licenceExpiresAt: true,
} as const;

@Injectable()
export class PetsService {
  constructor(private readonly prisma: PrismaService) {}

  async listPets(userId: string): Promise<PetSummaryDto[]> {
    const pets = await this.prisma.pet.findMany({
      where: { userId },
      select: PET_SUMMARY_SELECT,
      orderBy: { createdAt: 'desc' },
    });
    return pets.map(this.toSummaryDto);
  }

  async getPet(userId: string, petId: string): Promise<PetDetailDto> {
    const pet = await this.prisma.pet.findUnique({
      where: { id: petId },
      select: {
        ...PET_SUMMARY_SELECT,
        userId: true,
        applications: {
          select: {
            id: true,
            type: true,
            status: true,
            submittedAt: true,
            updatedAt: true,
          },
          orderBy: { submittedAt: 'desc' },
        },
      },
    });

    if (!pet) throw new NotFoundException('Pet not found');
    if (pet.userId !== userId) throw new ForbiddenException();

    const { userId: _uid, applications, ...rest } = pet;
    return {
      ...this.toSummaryDto(rest),
      applications: applications.map((a) => ({
        id: a.id,
        type: a.type as PetDetailDto['applications'][number]['type'],
        status: a.status as PetDetailDto['applications'][number]['status'],
        submittedAt: a.submittedAt.toISOString(),
        updatedAt: a.updatedAt.toISOString(),
      })),
    };
  }

  private toSummaryDto(pet: {
    id: string;
    name: string;
    species: string;
    breed: string;
    dob: Date;
    microchip: string | null;
    status: string;
    licenceNumber: string | null;
    licenceIssuedAt: Date | null;
    licenceExpiresAt: Date | null;
  }): PetSummaryDto {
    return {
      id: pet.id,
      name: pet.name,
      species: pet.species as PetSummaryDto['species'],
      breed: pet.breed,
      dob: pet.dob.toISOString().split('T')[0],
      microchip: pet.microchip,
      status: pet.status as PetSummaryDto['status'],
      licenceNumber: pet.licenceNumber,
      licenceIssuedAt: pet.licenceIssuedAt?.toISOString() ?? null,
      licenceExpiresAt: pet.licenceExpiresAt?.toISOString() ?? null,
    };
  }
}
