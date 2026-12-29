import type { ApplicationDocument, LicenceApplication } from '@petlanka/types';
import type { Prisma } from '../../../generated/prisma/client';

export const APPLICATION_SELECT = {
  id: true,
  seq: true,
  status: true,
  licenceType: true,
  feeAmount: true,
  paymentMethod: true,
  mockPayment: true,
  paidAt: true,
  createdAt: true,
  updatedAt: true,
  pet: { select: { id: true, name: true, species: true } },
  documents: {
    select: { id: true, kind: true, mimeType: true, size: true },
    orderBy: { kind: 'asc' },
  },
} satisfies Prisma.ApplicationSelect;

type ApplicationRow = Prisma.ApplicationGetPayload<{ select: typeof APPLICATION_SELECT }>;

const SRI_LANKA_OFFSET_MS = 330 * 60 * 1000;

export function toApplication(row: ApplicationRow): LicenceApplication {
  const { seq, feeAmount, paidAt, createdAt, updatedAt, documents, ...rest } = row;
  const year = new Date(createdAt.getTime() + SRI_LANKA_OFFSET_MS).getUTCFullYear();
  return {
    ...rest,
    number: `PL-APP-${year}-${String(seq).padStart(5, '0')}`,
    fee: feeAmount,
    paidAt: paidAt.toISOString(),
    submittedAt: createdAt.toISOString(),
    updatedAt: updatedAt.toISOString(),
    // stored as a string; only the three checked types are ever written
    documents: documents as ApplicationDocument[],
  };
}
