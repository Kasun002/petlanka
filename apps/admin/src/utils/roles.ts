import type { RoleName } from '@petlanka/types';

/** Only hides UI; the server enforces the permission table. */
export const hasRole = (role: RoleName | undefined, allowed: readonly RoleName[]): boolean =>
  role !== undefined && allowed.includes(role);
