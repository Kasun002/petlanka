import type { LicenceType, PageQuery, PetSex, PetSpecies } from './pet';

/**
 * Licence fees in rupees, by licence type and whether the pet is sterilised.
 * The server charges from this table; the client only displays it.
 */
export const LICENCE_FEES: Readonly<
  Record<LicenceType, Readonly<{ sterilised: number; unsterilised: number }>>
> = {
  ONE_YEAR: { sterilised: 1500, unsterilised: 2500 },
  // three years less 10%
  THREE_YEAR: { sterilised: 4050, unsterilised: 6750 },
};

export const licenceFee = (licenceType: LicenceType, sterilised: boolean): number =>
  LICENCE_FEES[licenceType][sterilised ? 'sterilised' : 'unsterilised'];

/** Maximum size of each uploaded document, in bytes. */
export const UPLOAD_MAX_BYTES = 4 * 1024 * 1024;

/** 8-30 letters, digits or hyphens. The server upper-cases it before storing. */
export const MICROCHIP_REGEX = /^[A-Za-z0-9-]{8,30}$/;

export const PAYMENT_METHODS = ['CARD', 'MOBILE_WALLET', 'BANK_TRANSFER'] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

/** CLOSED: an information request was not answered by its deadline. */
export const APPLICATION_STATUSES = [
  'PENDING',
  'INFO_REQUIRED',
  'APPROVED',
  'REJECTED',
  'CLOSED',
] as const;
export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

/** Documents an officer can ask for. Also the multipart field names of the response. */
export const REQUEST_DOCUMENT_CODES = [
  'MICROCHIP_CERTIFICATE',
  'STERILISATION_PROOF',
  'ADDRESS_PROOF',
  'PET_PHOTO',
] as const;
export type RequestDocumentCode = (typeof REQUEST_DOCUMENT_CODES)[number];
export type DocumentKind = 'PHOTO' | 'VACCINATION' | RequestDocumentCode;

export interface ApplicationDocument {
  id: string;
  kind: DocumentKind;
  mimeType: 'image/jpeg' | 'image/png' | 'application/pdf';
  /** Bytes. */
  size: number;
  /** Set on documents sent in answer to an information request. */
  infoRequestId: string | null;
}

export interface InfoRequest {
  id: string;
  /** The officer's message to the applicant. */
  message: string;
  documents: RequestDocumentCode[];
  questions: string[];
  /** Same order as `questions`; empty until answered. */
  answers: string[];
  /** ISO date-times. */
  requestedAt: string;
  respondBy: string;
  respondedAt: string | null;
}

/** POST, list item and detail of /api/v1/client/applications. */
export interface LicenceApplication {
  id: string;
  /** Shown to the user, e.g. `PL-APP-2026-00012`. */
  number: string;
  status: ApplicationStatus;
  pet: { id: string; name: string; species: PetSpecies };
  licenceType: LicenceType;
  /** Rupees. */
  fee: number;
  paymentMethod: PaymentMethod;
  /** True while payment is mocked: no money was taken. */
  mockPayment: boolean;
  /** ISO date-times. */
  paidAt: string;
  submittedAt: string;
  updatedAt: string;
  documents: ApplicationDocument[];
  /** When it was approved, rejected or closed. */
  decidedAt: string | null;
  /** Set only when REJECTED. */
  rejectionReason: string | null;
  /** Newest first. While INFO_REQUIRED, the first one is the open request. */
  infoRequests: InfoRequest[];
}

/**
 * Text fields of POST /api/v1/client/applications (multipart/form-data, so booleans travel as
 * `"true"`/`"false"`). Files go in `vaccination` (required) and `photo` (optional).
 */
export interface SubmitApplicationFields {
  /** Made once per filled form (`crypto.randomUUID()`) and reused on retry. */
  submissionId: string;
  name: string;
  species: PetSpecies;
  breed: string;
  colour: string;
  sex: PetSex;
  sterilised: boolean;
  /** `YYYY-MM-DD`, not in the future. */
  dob: string;
  microchip: string;
  /** Where the pet is kept, English names. Send both, or neither to use the profile address. */
  city?: string;
  district?: string;
  licenceType: LicenceType;
  paymentMethod: PaymentMethod;
}

/** Query of GET /api/v1/client/applications. */
export interface ApplicationQuery extends PageQuery {
  petId?: string;
}
