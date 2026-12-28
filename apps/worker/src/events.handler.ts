import { Controller, Logger } from '@nestjs/common';
import { EventPattern, Payload } from '@nestjs/microservices';
import { PrismaService } from './prisma.service';
import { IdempotencyService } from './idempotency.service';
import {
  EventType,
  type DomainEvent,
  type ApplicationCreatedPayload,
  type ApplicationStatusChangedPayload,
  type LicenceIssuedPayload,
  type UserRegisteredPayload,
} from '@petlanka/types';

@Controller()
export class EventsHandler {
  private readonly logger = new Logger(EventsHandler.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly idempotency: IdempotencyService,
  ) {}

  @EventPattern('petlanka.domain-events')
  async handle(@Payload() message: { value: string }) {
    let event: DomainEvent;
    try {
      event = JSON.parse(message.value) as DomainEvent;
    } catch {
      this.logger.error('Failed to parse event', message.value);
      return;
    }

    if (await this.idempotency.isDuplicate(event.eventId)) {
      this.logger.debug(`Duplicate event skipped: ${event.eventId}`);
      return;
    }

    switch (event.eventType) {
      case EventType.APPLICATION_CREATED:
        await this.onApplicationCreated(event as DomainEvent<ApplicationCreatedPayload>);
        break;
      case EventType.APPLICATION_STATUS_CHANGED:
        await this.onApplicationStatusChanged(event as DomainEvent<ApplicationStatusChangedPayload>);
        break;
      case EventType.LICENCE_ISSUED:
        await this.onLicenceIssued(event as DomainEvent<LicenceIssuedPayload>);
        break;
      case EventType.USER_REGISTERED:
        await this.onUserRegistered(event as DomainEvent<UserRegisteredPayload>);
        break;
      default:
        this.logger.warn(`Unknown event type: ${event.eventType}`);
    }
  }

  private async onApplicationCreated(event: DomainEvent<ApplicationCreatedPayload>) {
    const { userId, petName } = event.payload;
    await this.prisma.notification.create({
      data: {
        userId,
        type: 'INFO',
        title: 'Application submitted',
        body: `Your application for ${petName} has been received and is under review.`,
        route: `/applications/${event.payload.applicationId}`,
      },
    });
  }

  private async onApplicationStatusChanged(event: DomainEvent<ApplicationStatusChangedPayload>) {
    const { userId, petName, toStatus, officerNoteText } = event.payload;

    const typeMap: Record<string, string> = {
      APPROVED: 'SUCCESS',
      REJECTED: 'INFO',
      INFO_REQUIRED: 'ACTION',
    };
    const notifType = typeMap[toStatus] ?? 'INFO';

    const bodyMap: Record<string, string> = {
      APPROVED: `Your application for ${petName} has been approved.`,
      REJECTED: `Your application for ${petName} has been rejected.${officerNoteText ? ` Note: ${officerNoteText}` : ''}`,
      INFO_REQUIRED: `Additional information is required for ${petName}'s application.`,
    };

    await this.prisma.notification.create({
      data: {
        userId,
        type: notifType,
        title: `Application ${toStatus.toLowerCase().replace('_', ' ')}`,
        body: bodyMap[toStatus] ?? `Application status changed to ${toStatus}.`,
        route: `/applications/${event.payload.applicationId}`,
      },
    });
  }

  private async onLicenceIssued(event: DomainEvent<LicenceIssuedPayload>) {
    const { userId, petId, licenceNumber, expiresAt } = event.payload;
    const pet = await this.prisma.pet.findUnique({ where: { id: petId }, select: { name: true } });

    await this.prisma.$transaction([
      this.prisma.pet.update({
        where: { id: petId },
        data: {
          status: 'ACTIVE',
          licenceNumber,
          licenceIssuedAt: new Date(),
          licenceExpiresAt: new Date(expiresAt),
        },
      }),
      this.prisma.notification.create({
        data: {
          userId,
          type: 'SUCCESS',
          title: 'Licence issued',
          body: `Licence ${licenceNumber} has been issued for ${pet?.name ?? 'your pet'}. Expires ${new Date(expiresAt).toLocaleDateString()}.`,
          route: `/pets/${petId}`,
        },
      }),
    ]);
  }

  private async onUserRegistered(event: DomainEvent<UserRegisteredPayload>) {
    const { userId } = event.payload;
    await this.prisma.notification.create({
      data: {
        userId,
        type: 'INFO',
        title: 'Welcome to PetLanka',
        body: 'Your account is set up. You can now register your pets and apply for licences.',
        route: '/dashboard',
      },
    });
  }
}
