import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { licenceFee } from '@petlanka/types';
import type { ApplicationQuery, LicenceApplication, PaginatedResponse } from '@petlanka/types';
import { PrismaService } from '../../prisma/prisma.service';
import { today } from '../pets/pet-status';
import { closeOverdue } from './application-expiry';
import { APPLICATION_SELECT, toApplication } from './application.mapper';
import { checkDocuments, DocumentStorage, UploadedDocuments } from './document-storage';
import { MICROCHIP_TAKEN, reclaimPet } from './reclaim-pet';
import type { SubmitApplicationDto } from './dto/submit-application.dto';

const DEFAULT_LIMIT = 20;

@Injectable()
export class ApplicationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: DocumentStorage,
    private readonly config: ConfigService,
  ) {}

  /**
   * Creates the pet (no licence yet), or reclaims a rejected one, and its application. Payment is
   * mocked.
   */
  async submit(
    ownerId: string,
    dto: SubmitApplicationDto,
    files: UploadedDocuments,
  ): Promise<LicenceApplication> {
    if (this.config.get('NODE_ENV') === 'production') {
      throw new ServiceUnavailableException('Online payment is not available yet');
    }
    const { submissionId, licenceType, paymentMethod, dob, city, district, ...pet } = dto;
    const sent = await this.findSubmission(ownerId, submissionId);
    if (sent) return sent;
    if (new Date(dob) > today()) {
      throw new BadRequestException('Date of birth cannot be in the future');
    }
    const documents = checkDocuments(files);
    const place = await this.placeKept(ownerId, city, district);
    const details = { ...pet, ...place, dob: new Date(dob) };
    // an unanswered request past its deadline no longer blocks applying again
    await closeOverdue(this.prisma);
    const known = await this.findPet(pet.microchip);

    try {
      await this.storage.save(documents);
      const row = await this.prisma.$transaction(async (tx) => {
        if (known) await reclaimPet(tx, known.id, ownerId, details);
        return tx.application.create({
          data: {
            owner: { connect: { id: ownerId } },
            submissionId,
            licenceType,
            paymentMethod,
            feeAmount: licenceFee(licenceType, pet.sterilised),
            mockPayment: true,
            paidAt: new Date(),
            pet: known ? { connect: { id: known.id } } : { create: { ...details, ownerId } },
            documents: { create: documents.map(({ buffer: _, ...document }) => document) },
          },
          select: APPLICATION_SELECT,
        });
      });
      return toApplication(row);
    } catch (error) {
      await this.storage.remove(documents);
      const code = (error as { code?: string }).code;
      if (code !== 'P2002' && !(error instanceof ConflictException)) throw error;
      // a concurrent request won: either this same submission, or the same microchip
      const sent = await this.findSubmission(ownerId, submissionId);
      if (sent) return sent;
      if (code === 'P2002' && (await this.findPet(pet.microchip))) {
        throw new ConflictException(MICROCHIP_TAKEN);
      }
      throw error;
    }
  }

  async listOwn(
    ownerId: string,
    { page = 1, limit = DEFAULT_LIMIT, petId }: ApplicationQuery,
  ): Promise<PaginatedResponse<LicenceApplication>> {
    await closeOverdue(this.prisma);
    const where = { ownerId, petId };
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.application.findMany({
        where,
        select: APPLICATION_SELECT,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.application.count({ where }),
    ]);
    return { data: rows.map(toApplication), total, page, limit };
  }

  async getOwn(ownerId: string, id: string): Promise<LicenceApplication> {
    await closeOverdue(this.prisma);
    const row = await this.prisma.application.findFirst({
      where: { id, ownerId },
      select: APPLICATION_SELECT,
    });
    if (!row) throw new NotFoundException('Application not found');
    return toApplication(row);
  }

  async getOwnDocument(
    ownerId: string,
    applicationId: string,
    id: string,
  ): Promise<{ data: Buffer; mimeType: string; fileName: string }> {
    const row = await this.prisma.applicationDocument.findFirst({
      where: { id, applicationId, application: { ownerId } },
      select: { storedName: true, mimeType: true },
    });
    if (!row) throw new NotFoundException('Document not found');
    const data = await this.storage.read(row.storedName);
    return { data, mimeType: row.mimeType, fileName: row.storedName };
  }

  private async findSubmission(
    ownerId: string,
    submissionId: string,
  ): Promise<LicenceApplication | null> {
    const row = await this.prisma.application.findFirst({
      where: { ownerId, submissionId },
      select: APPLICATION_SELECT,
    });
    return row && toApplication(row);
  }

  private findPet(microchip: string): Promise<{ id: string } | null> {
    return this.prisma.pet.findFirst({ where: { microchip }, select: { id: true } });
  }

  private async placeKept(
    ownerId: string,
    city?: string,
    district?: string,
  ): Promise<{ city: string; district: string }> {
    const user = await this.prisma.user.findUnique({
      where: { id: ownerId },
      select: { fullName: true, city: true, district: true },
    });
    const place = { city: city ?? user?.city, district: district ?? user?.district };
    if (!user?.fullName || !place.city || !place.district) {
      throw new BadRequestException('Complete your profile before applying');
    }
    return { city: place.city, district: place.district };
  }
}
