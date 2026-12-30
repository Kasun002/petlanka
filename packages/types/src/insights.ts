import type { AdminApplicationListItem } from './application-review';
import { RoleName } from './auth';
import type { PageQuery } from './pet';

/** Who may list owners (personal data) and see reports (totals over all applications). */
export const OWNER_ROLES: readonly RoleName[] = [RoleName.SUPER_ADMIN, RoleName.ADMIN];
export const REPORT_ROLES: readonly RoleName[] = [RoleName.SUPER_ADMIN, RoleName.ADMIN];

export interface Revenue {
  /** Whole rupees. */
  amount: number;
  /** True if any of the payments is mocked: no money was taken. */
  testData: boolean;
}

/** GET /api/v1/admin/dashboard. Months are Asia/Colombo calendar months. */
export interface AdminDashboard {
  registeredPets: number;
  /** Licence expiry today or later. */
  activeLicences: number;
  /** PENDING; for a reviewer, only those assigned to them. */
  pendingApplications: number;
  /** Null for a reviewer. */
  revenueThisMonth: Revenue | null;
  /** Up to 5, newest first; for a reviewer, only those assigned to them. */
  recentApplications: AdminApplicationListItem[];
}

/** Query of GET /api/v1/admin/owners. Omit a filter instead of sending an empty string. */
export interface AdminOwnerQuery extends PageQuery {
  /** Name, NIC, email or phone; case-insensitive substring. */
  search?: string;
  district?: string;
  status?: 'ACTIVE' | 'INACTIVE';
}

export interface AdminOwner {
  id: string;
  fullName: string | null;
  nic: string | null;
  phone: string | null;
  email: string | null;
  district: string | null;
  petCount: number;
  isActive: boolean;
  /** ISO date-time. */
  registeredAt: string;
}

/** GET /api/v1/admin/reports. */
export interface AdminReport {
  summary: {
    totalApplications: number;
    approved: number;
    /** Submission to approval or rejection; one decimal; null if none decided. */
    averageProcessingDays: number | null;
    revenueYearToDate: Revenue;
  };
  /** Six months, oldest first, ending with the current one. `month` is `YYYY-MM`. */
  monthly: { month: string; applications: number; approved: number }[];
  /** Applications by the pet's district, largest first; districts with none are left out. */
  byDistrict: { district: string; count: number }[];
}
