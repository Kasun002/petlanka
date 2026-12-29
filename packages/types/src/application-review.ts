import type { ApplicationStatus, LicenceApplication, RequestDocumentCode } from './application';
import type { LicenceType, PageQuery, Pet, PetSpecies } from './pet';
import type { PaginatedResponse } from '.';

export const RESPONSE_DEADLINE_DAYS = [3, 7, 14] as const;
export type ResponseDeadlineDays = (typeof RESPONSE_DEADLINE_DAYS)[number];

/** Character limits of the review texts. */
export const REVIEW_LIMITS = {
  reason: 500,
  message: 1000,
  question: 200,
  questions: 5,
  answer: 500,
  notes: 2000,
} as const;

/** Query of GET /api/v1/admin/applications. Omit a filter instead of sending an empty string. */
export interface AdminApplicationQuery extends PageQuery {
  status?: ApplicationStatus;
  /** Where the pet is kept, English name. */
  district?: string;
  /** Application number, applicant name, NIC, pet name or microchip. */
  search?: string;
  /** `unassigned` or an admin id. `unassigned` without `status` means PENDING and INFO_REQUIRED. */
  assignee?: string;
}

export interface AdminApplicationListItem {
  id: string;
  number: string;
  status: ApplicationStatus;
  applicantName: string | null;
  pet: { id: string; name: string; species: PetSpecies };
  district: string;
  licenceType: LicenceType;
  submittedAt: string;
  assignee: Assignee | null;
}

export interface Assignee {
  id: string;
  name: string;
}

export interface AdminApplicationList extends PaginatedResponse<AdminApplicationListItem> {
  /** Per status, with every filter but `status` applied. */
  counts: Record<ApplicationStatus, number>;
}

/** GET /api/v1/admin/applications/:id, and the response of every admin action on it. */
export interface AdminApplication extends Omit<LicenceApplication, 'pet'> {
  pet: Pet;
  applicant: {
    id: string;
    fullName: string | null;
    nic: string | null;
    phone: string | null;
    email: string | null;
    streetAddress: string | null;
    city: string | null;
    district: string | null;
    province: string | null;
  };
  /** Null while open, and when closed by the deadline. */
  decidedBy: { id: string; name: string } | null;
  assignee: Assignee | null;
  /** Internal; never sent to clients. */
  reviewNotes: string | null;
}

/** Body of POST /api/v1/admin/applications/:id/reject. */
export interface RejectApplicationBody {
  /** Shown to the applicant. */
  reason: string;
}

/** Body of POST /api/v1/admin/applications/:id/request-info. At least one document or question. */
export interface RequestInfoBody {
  documents: RequestDocumentCode[];
  questions: string[];
  message: string;
  deadlineDays: ResponseDeadlineDays;
}

/** Body of PUT /api/v1/admin/applications/:id/notes. An empty string clears them. */
export interface ReviewNotesBody {
  notes: string;
}

/**
 * Text fields of POST /api/v1/client/applications/:id/response (multipart/form-data). Each requested
 * document is a file field named by its code.
 */
export interface RespondFields {
  /** `infoRequests[0].id` of the application. */
  requestId: string;
  /** One per question, same order: repeat the `answers` field. */
  answers?: string[];
}
