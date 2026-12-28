import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'crypto';
import { PrismaService } from '../../../prisma/prisma.service';
import { KafkaProducerService } from '../../shared/kafka/kafka-producer.service';
import type {
  ApplicationDetailDto,
  ApplicationResponseDto,
  ApplicationSummaryDto,
  CreateApplicationResultDto,
  EventType,
  ApplicationCreatedPayload,
  DomainEvent,
} from '@petlanka/types';
import { EventType as ET } from '@petlanka/types';
import type { CreateApplicationDto } from './dto/create-application.dto';
import type { RespondApplicationDto } from './dto/respond-application.dto';

const APP_SUMMARY_SELECT = {
  id: true,
  petId: true,
  type: true,
  status: true,
  submittedAt: true,
  updatedAt: true,
  pet: { select: { name: true, species: true } },
} as const;

@Injectable()
export class ApplicationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly kafka: KafkaProducerService,
  ) {}

  async listApplications(userId: string): Promise<ApplicationSummaryDto[]> {
    const apps = await this.prisma.application.findMany({
      where: { userId },
      select: APP_SUMMARY_SELECT,
      orderBy: { submittedAt: 'desc' },
    });
    return apps.map(this.toSummaryDto);
  }

  async getApplication(userId: string, appId: string): Promise<ApplicationDetailDto> {
    const app = await this.prisma.application.findUnique({
      where: { id: appId },
      select: {
        ...APP_SUMMARY_SELECT,
        userId: true,
        officerNotes: { select: { id: true, text: true, createdAt: true }, orderBy: { createdAt: 'asc' } },
        responses: { select: { id: true, text: true, createdAt: true }, orderBy: { createdAt: 'asc' } },
      },
    });

    if (!app) throw new NotFoundException('Application not found');
    if (app.userId !== userId) throw new ForbiddenException();

    return {
      ...this.toSummaryDto(app),
      officerNotes: app.officerNotes.map((n) => ({ id: n.id, text: n.text, createdAt: n.createdAt.toISOString() })),
      responses: app.responses.map((r) => ({ id: r.id, text: r.text, createdAt: r.createdAt.toISOString() })),
    };
  }

  async createApplication(userId: string, dto: CreateApplicationDto): Promise<CreateApplicationResultDto> {
    let petId: string;
    let appId: string;
    let petName: string;
    let petSpecies: string;

    if (dto.petId) {
      // RENEWAL — verify ownership
      const pet = await this.prisma.pet.findUnique({ where: { id: dto.petId } });
      if (!pet) throw new NotFoundException('Pet not found');
      if (pet.userId !== userId) throw new ForbiddenException();
      petId = pet.id;
      petName = pet.name;
      petSpecies = pet.species;

      const app = await this.prisma.application.create({
        data: { userId, petId, type: 'RENEWAL' },
        select: { id: true, status: true },
      });
      appId = app.id;
    } else {
      // NEW — atomic Pet + Application creation
      const result = await this.prisma.$transaction(async (tx) => {
        const pet = await tx.pet.create({
          data: {
            userId,
            name: dto.petName!,
            species: dto.species!,
            breed: dto.breed!,
            dob: new Date(dto.dob!),
            microchip: dto.microchip ?? null,
          },
          select: { id: true, name: true, species: true },
        });
        const app = await tx.application.create({
          data: { userId, petId: pet.id, type: 'NEW' },
          select: { id: true, status: true },
        });
        return { pet, app };
      });
      petId = result.pet.id;
      petName = result.pet.name;
      petSpecies = result.pet.species;
      appId = result.app.id;
    }

    // ponytail: fire-and-forget — upgrade to transactional outbox when SLA is defined
    const event: DomainEvent<ApplicationCreatedPayload> = {
      eventId: randomUUID(),
      eventType: ET.APPLICATION_CREATED,
      source: 'api',
      occurredAt: new Date().toISOString(),
      payload: { applicationId: appId, userId, petName, petSpecies },
    };
    void this.kafka.emit(event);

    return { id: appId, petId, type: dto.petId ? 'RENEWAL' : 'NEW', status: 'PENDING' };
  }

  async respondToApplication(userId: string, appId: string, dto: RespondApplicationDto): Promise<ApplicationResponseDto> {
    const app = await this.prisma.application.findUnique({
      where: { id: appId },
      select: { userId: true, status: true },
    });
    if (!app) throw new NotFoundException('Application not found');
    if (app.userId !== userId) throw new ForbiddenException();
    if (app.status !== 'INFO_REQUIRED') throw new ForbiddenException('Application is not awaiting a response');

    const response = await this.prisma.applicationResponse.create({
      data: { applicationId: appId, text: dto.text },
      select: { id: true, text: true, createdAt: true },
    });
    return { id: response.id, text: response.text, createdAt: response.createdAt.toISOString() };
  }

  private toSummaryDto(app: {
    id: string;
    petId: string;
    type: string;
    status: string;
    submittedAt: Date;
    updatedAt: Date;
    pet: { name: string; species: string };
  }): ApplicationSummaryDto {
    return {
      id: app.id,
      petId: app.petId,
      petName: app.pet.name,
      petSpecies: app.pet.species as ApplicationSummaryDto['petSpecies'],
      type: app.type as ApplicationSummaryDto['type'],
      status: app.status as ApplicationSummaryDto['status'],
      submittedAt: app.submittedAt.toISOString(),
      updatedAt: app.updatedAt.toISOString(),
    };
  }
}
