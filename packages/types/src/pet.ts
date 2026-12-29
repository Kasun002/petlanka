export const PET_SPECIES = ['Dog', 'Cat', 'Bird', 'Rabbit', 'Other'] as const;
export type PetSpecies = (typeof PET_SPECIES)[number];

/**
 * Derived from the licence expiry date (Asia/Colombo), never stored.
 * PENDING: no licence yet. EXPIRES: expires within 30 days, today included. EXPIRED: before today.
 */
export const PET_STATUSES = ['ACTIVE', 'EXPIRES', 'EXPIRED', 'PENDING'] as const;
export type PetStatus = (typeof PET_STATUSES)[number];

export type PetSex = 'Male' | 'Female';
export type LicenceType = 'ONE_YEAR' | 'THREE_YEAR';

/** GET /api/v1/client/pets (list item) and /client/pets/:id. Dates are `YYYY-MM-DD`. */
export interface Pet {
  id: string;
  name: string;
  species: PetSpecies;
  breed: string;
  colour: string | null;
  sex: PetSex;
  sterilised: boolean;
  dob: string;
  microchip: string | null;
  /** Where the pet is kept. English names. */
  city: string;
  district: string;
  status: PetStatus;
  /** The four licence fields are all set or all null. */
  licenceNumber: string | null;
  licenceType: LicenceType | null;
  licenceIssuedAt: string | null;
  licenceExpiresAt: string | null;
}

/** GET /api/v1/admin/pets (list item) and /admin/pets/:id. */
export interface AdminPet extends Pet {
  owner: { id: string; fullName: string | null };
  /** ISO date-time. */
  registeredAt: string;
}

export interface PageQuery {
  page?: number;
  /** Default 20, maximum 50. */
  limit?: number;
}

/** Query of GET /api/v1/admin/pets. Omit a filter instead of sending an empty string. */
export interface AdminPetQuery extends PageQuery {
  /** Pet name, owner name, microchip or licence number; case-insensitive substring. */
  search?: string;
  species?: PetSpecies;
  status?: PetStatus;
  district?: string;
}
