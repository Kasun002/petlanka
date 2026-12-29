import type { AdminPet, Pet } from '@petlanka/types';
import type { Prisma } from '../../../generated/prisma/client';
import { petStatus } from './pet-status';

export const PET_SELECT = {
  id: true,
  name: true,
  species: true,
  breed: true,
  colour: true,
  sex: true,
  sterilised: true,
  dob: true,
  microchip: true,
  city: true,
  district: true,
  licenceNumber: true,
  licenceType: true,
  licenceIssuedAt: true,
  licenceExpiresAt: true,
} satisfies Prisma.PetSelect;

export const ADMIN_PET_SELECT = {
  ...PET_SELECT,
  createdAt: true,
  owner: { select: { id: true, fullName: true } },
} satisfies Prisma.PetSelect;

type PetRow = Prisma.PetGetPayload<{ select: typeof PET_SELECT }>;
type AdminPetRow = Prisma.PetGetPayload<{ select: typeof ADMIN_PET_SELECT }>;

const isoDate = (date: Date): string => date.toISOString().slice(0, 10);

export const toPet = ({ dob, licenceIssuedAt, licenceExpiresAt, ...row }: PetRow): Pet => ({
  ...row,
  dob: isoDate(dob),
  status: petStatus(licenceExpiresAt),
  licenceIssuedAt: licenceIssuedAt && isoDate(licenceIssuedAt),
  licenceExpiresAt: licenceExpiresAt && isoDate(licenceExpiresAt),
});

export const toAdminPet = ({ owner, createdAt, ...row }: AdminPetRow): AdminPet => ({
  ...toPet(row),
  owner,
  registeredAt: createdAt.toISOString(),
});
