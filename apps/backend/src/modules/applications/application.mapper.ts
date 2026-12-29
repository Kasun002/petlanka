import type {
  ApplicationDocument,
  InfoRequest,
  LicenceApplication,
  RequestDocumentCode,
} from '@petlanka/types';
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
    select: { id: true, kind: true, mimeType: true, size: true, infoRequestId: true },
    orderBy: [{ createdAt: 'asc' }, { kind: 'asc' }],
  },
  decidedAt: true,
  rejectionReason: true,
  infoRequests: {
    select: {
      id: true,
      message: true,
      documents: true,
      questions: true,
      answers: true,
      createdAt: true,
      respondBy: true,
      respondedAt: true,
    },
    orderBy: { createdAt: 'desc' },
  },
} satisfies Prisma.ApplicationSelect;

type ApplicationRow = Prisma.ApplicationGetPayload<{ select: typeof APPLICATION_SELECT }>;

const SRI_LANKA_OFFSET_MS = 330 * 60 * 1000;

/** `PREFIX-<year in Sri Lanka>-00012`. */
export function yearNumber(prefix: string, date: Date, seq: number): string {
  const year = new Date(date.getTime() + SRI_LANKA_OFFSET_MS).getUTCFullYear();
  return `${prefix}-${year}-${String(seq).padStart(5, '0')}`;
}

function toInfoRequest(row: ApplicationRow['infoRequests'][number]): InfoRequest {
  const { documents, createdAt, respondBy, respondedAt, ...rest } = row;
  return {
    ...rest,
    // only requestable codes are ever written
    documents: documents as RequestDocumentCode[],
    requestedAt: createdAt.toISOString(),
    respondBy: respondBy.toISOString(),
    respondedAt: respondedAt?.toISOString() ?? null,
  };
}

export function toApplication(row: ApplicationRow): LicenceApplication {
  const { seq, feeAmount, paidAt, createdAt, updatedAt, documents, ...rest } = row;
  const { decidedAt, infoRequests, ...shared } = rest;
  return {
    ...shared,
    number: yearNumber('PL-APP', createdAt, seq),
    decidedAt: decidedAt?.toISOString() ?? null,
    infoRequests: infoRequests.map(toInfoRequest),
    fee: feeAmount,
    paidAt: paidAt.toISOString(),
    submittedAt: createdAt.toISOString(),
    updatedAt: updatedAt.toISOString(),
    // stored as a string; only the three checked types are ever written
    documents: documents as ApplicationDocument[],
  };
}
