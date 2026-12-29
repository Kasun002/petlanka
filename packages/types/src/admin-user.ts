import { RoleName } from './auth';
import type { PageQuery } from './pet';

/** SUPER_ADMIN = "Super admin", ADMIN = "Manager", MODERATOR = "Reviewer" in the design. */
export const MANAGE_USERS_ROLES: readonly RoleName[] = [RoleName.SUPER_ADMIN];
/** Who may assign and reassign applications and see the reviewer workload. */
export const ASSIGN_ROLES: readonly RoleName[] = [RoleName.SUPER_ADMIN, RoleName.ADMIN];

export const ADMIN_NAME_MAX = 60;
export const ASSIGN_BATCH_MAX = 50;

/** GET /api/v1/admin/users list item. */
export interface AdminAccount {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: RoleName;
  district: string | null;
  isActive: boolean;
  /** Last sign-in or token refresh; null if never. */
  lastActiveAt: string | null;
  createdAt: string;
}

/** Query of GET /api/v1/admin/users. Omit a filter instead of sending an empty string. */
export interface AdminAccountQuery extends PageQuery {
  role?: RoleName;
  district?: string;
  status?: 'ACTIVE' | 'INACTIVE';
  /** Name or email. */
  search?: string;
}

/** Body of POST /api/v1/admin/users. */
export interface CreateAdminAccountBody {
  email: string;
  firstName: string;
  lastName: string;
  role: RoleName;
  /** English district name. */
  district?: string;
}

export interface CreatedAdminAccount {
  user: AdminAccount;
  /** Shown once; only its hash is stored. */
  initialPassword: string;
}

/** Body of PATCH /api/v1/admin/users/:id. Send only what changes; `district: null` clears it. */
export interface UpdateAdminAccountBody {
  firstName?: string;
  lastName?: string;
  role?: RoleName;
  district?: string | null;
}

/** GET /api/v1/admin/assignments/reviewers: every active admin, any role. */
export interface Reviewer {
  id: string;
  name: string;
  role: RoleName;
  district: string | null;
  /** Assigned applications that are PENDING or INFO_REQUIRED. */
  activeCount: number;
}

/** Body of POST /api/v1/admin/assignments. All items are applied, or none. */
export interface AssignApplicationsBody {
  assignments: {
    applicationId: string;
    assigneeId: string;
    /** `assignee.id` as last read, or null if it was unassigned. A mismatch is 409. */
    previousAssigneeId: string | null;
  }[];
}

export interface AssignApplicationsResponse {
  assigned: number;
}
