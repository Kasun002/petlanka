// Domain event contracts — shared between API (producer) and Worker (consumer).

export interface DomainEvent<T = unknown> {
  eventId: string;      // UUID — used for idempotency in Worker
  eventType: string;    // discriminator — see EventType enum
  source: 'api' | 'admin' | 'cron';
  occurredAt: string;   // ISO 8601
  payload: T;
}

export enum EventType {
  APPLICATION_CREATED        = 'application.created',
  APPLICATION_STATUS_CHANGED = 'application.status.changed',
  LICENCE_ISSUED             = 'licence.issued',
  USER_REGISTERED            = 'user.registered',
}

export interface ApplicationCreatedPayload {
  applicationId: string;
  userId: string;
  petName: string;
  petSpecies: string;
}

export interface ApplicationStatusChangedPayload {
  applicationId: string;
  userId: string;
  petName: string;
  fromStatus: string;
  toStatus: string;
  officerNoteText?: string;
}

export interface LicenceIssuedPayload {
  applicationId: string;
  petId: string;
  userId: string;
  licenceNumber: string;
  expiresAt: string;
}

export interface UserRegisteredPayload {
  userId: string;
  phone?: string;
  email?: string;
}
