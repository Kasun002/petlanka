import type { LicenceType } from './pet';
import { RoleName } from './auth';

export const EDIT_SETTINGS_ROLES: readonly RoleName[] = [RoleName.SUPER_ADMIN];

/** Whole rupees. */
export type LicenceFees = Record<LicenceType, { sterilised: number; unsterilised: number }>;

export const licenceFee = (
  fees: LicenceFees,
  licenceType: LicenceType,
  sterilised: boolean,
): number => fees[licenceType][sterilised ? 'sterilised' : 'unsterilised'];

export const SETTINGS_LIMITS = {
  organisationName: 100,
  officeHours: 100,
  minFee: 1,
  maxFee: 1_000_000,
} as const;

/** Empty, or up to 20 digits, spaces, `+`, `-` and brackets with at least 7 digits. */
export const SUPPORT_PHONE_REGEX = /^$|^(?=(?:[^0-9]*[0-9]){7})[0-9+() -]{7,20}$/;

/** Empty, or `name@domain.tld` (ASCII, top level of 2 letters or more). The form and the server share it. */
export const SUPPORT_EMAIL_REGEX =
  /^$|^[\w!#$%&'*+/=?^`{|}~-]+(\.[\w!#$%&'*+/=?^`{|}~-]+)*@([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i;

/** GET /api/v1/{client,admin}/settings. Empty strings mean "not set": show nothing. */
export interface AppSettings {
  organisationName: string;
  supportEmail: string;
  supportPhone: string;
  officeHours: string;
  /** English district names where applications can be submitted. */
  districts: string[];
  fees: LicenceFees;
}

/** Body of PUT /api/v1/admin/settings: the whole object. */
export type UpdateSettingsBody = AppSettings;
