// Client-facing DTO types — API response shapes for all client endpoints.

export interface UserProfileDto {
  id: string;
  fullName: string | null;
  nic: string | null;
  phone: string | null;
  email: string | null;
  province: string | null;
  district: string | null;
  city: string | null;
  streetAddress: string | null;
}

export type PetStatus = 'PENDING' | 'ACTIVE' | 'EXPIRES' | 'EXPIRED';
export type PetSpecies = 'DOG' | 'CAT' | 'BIRD' | 'RABBIT' | 'OTHER';

export interface PetSummaryDto {
  id: string;
  name: string;
  species: PetSpecies;
  breed: string;
  dob: string;
  microchip: string | null;
  status: PetStatus;
  licenceNumber: string | null;
  licenceIssuedAt: string | null;
  licenceExpiresAt: string | null;
}

export interface PetApplicationHistoryItem {
  id: string;
  type: AppType;
  status: AppStatus;
  submittedAt: string;
  updatedAt: string;
}

export interface PetDetailDto extends PetSummaryDto {
  applications: PetApplicationHistoryItem[];
}

export type AppStatus = 'PENDING' | 'INFO_REQUIRED' | 'APPROVED' | 'REJECTED';
export type AppType = 'NEW' | 'RENEWAL';

export interface OfficerNoteDto {
  id: string;
  text: string;
  createdAt: string;
}

export interface ApplicationResponseDto {
  id: string;
  text: string;
  createdAt: string;
}

export interface ApplicationSummaryDto {
  id: string;
  petId: string;
  petName: string;
  petSpecies: PetSpecies;
  type: AppType;
  status: AppStatus;
  submittedAt: string;
  updatedAt: string;
}

export interface ApplicationDetailDto extends ApplicationSummaryDto {
  officerNotes: OfficerNoteDto[];
  responses: ApplicationResponseDto[];
}

export interface CreateApplicationResultDto {
  id: string;
  petId: string;
  type: AppType;
  status: AppStatus;
}

export type ClientNotificationType = 'ACTION' | 'REMINDER' | 'SUCCESS' | 'INFO';

export interface NotificationDto {
  id: string;
  type: ClientNotificationType;
  title: string;
  body: string;
  route: string;
  read: boolean;
  createdAt: string;
}
