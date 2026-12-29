import { ASSIGN_ROLES } from '@petlanka/types';
import type { ApplicationStatus, AuthenticatedUser } from '@petlanka/types';

/** Statuses an application can still be worked on, and so assigned. */
export const OPEN_STATUSES: ApplicationStatus[] = ['PENDING', 'INFO_REQUIRED'];

/** Filter for what this admin may see: everyone but assigners gets only their own assignments. */
export function scopeFor(admin: AuthenticatedUser): { assigneeId?: string } {
  return admin.role && ASSIGN_ROLES.includes(admin.role) ? {} : { assigneeId: admin.id };
}
