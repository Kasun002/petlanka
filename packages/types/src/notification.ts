import type { PaginatedResponse } from '.';

/** In-app only: nothing is sent by email or SMS. */
export const NOTIFICATION_TYPES = [
  /** Client: your application was received. Admin: a new application (SUPER_ADMIN, ADMIN). */
  'APPLICATION_SUBMITTED',
  'INFO_REQUESTED',
  'APPLICATION_APPROVED',
  'APPLICATION_REJECTED',
  /** The information request was not answered in time. */
  'APPLICATION_CLOSED',
  /** A licence expires within 30 days. There is no renewal yet: do not offer one. */
  'LICENCE_EXPIRING',
  /** Admin: assigned to you. */
  'APPLICATION_ASSIGNED',
  /** Admin: an open application went back to unassigned (SUPER_ADMIN, ADMIN). */
  'ASSIGNMENT_NEEDED',
] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

/** The client builds the text and the link from `type` and these ids. */
export interface AppNotification {
  id: string;
  type: NotificationType;
  /** ISO date-time. */
  createdAt: string;
  read: boolean;
  /** Null for LICENCE_EXPIRING. */
  application: { id: string; number: string } | null;
  pet: { id: string; name: string };
  /** `YYYY-MM-DD`; set only for LICENCE_EXPIRING. */
  expiresAt: string | null;
}

/** GET /api/v1/{client,admin}/notifications, newest first. */
export interface NotificationList extends PaginatedResponse<AppNotification> {
  /** All unread ones of the caller, not only this page. */
  unread: number;
}
