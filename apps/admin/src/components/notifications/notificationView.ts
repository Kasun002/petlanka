import type { TFunction } from 'i18next';
import { formatDate } from '@petlanka/i18n';
import type { AppNotification, NotificationType } from '@petlanka/types';

const ACTION = { path: 'M12 3.5a8.5 8.5 0 1 0 5.2 15.2L21 20l-1.3-3.8A8.5 8.5 0 0 0 12 3.5ZM12 8v5M12 15.5h.01', color: 'bg-[#EFEAFB] text-[#5B3FA8]' };
const EXPIRY = { path: 'M4 10a8 8 0 0 1 14-4.5M20 14a8 8 0 0 1-14 4.5M18 3v4h-4M6 21v-4h4', color: 'bg-[#FCF0DA] text-[#B4740C]' };
const SUCCESS = { path: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM8 12.5l2.5 2.5L16 9.5', color: 'bg-[#E5F5EC] text-[#1E8A5F]' };
const INFO = { path: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM12 8v4M12 16h.01', color: 'bg-[#EAF2FB] text-[#2461C7]' };
const REFUSED = { path: INFO.path, color: 'bg-[#FDEBEA] text-[#C0362C]' };

export const ICONS: Record<NotificationType, { path: string; color: string }> = {
  APPLICATION_SUBMITTED: INFO,
  INFO_REQUESTED: ACTION,
  APPLICATION_APPROVED: SUCCESS,
  APPLICATION_REJECTED: REFUSED,
  APPLICATION_CLOSED: REFUSED,
  LICENCE_EXPIRING: EXPIRY,
  APPLICATION_ASSIGNED: INFO,
  ASSIGNMENT_NEEDED: INFO,
};

export const notificationLink = ({ type, application, pet }: AppNotification): string => {
  if (type === 'ASSIGNMENT_NEEDED') return '/assign';
  return type !== 'LICENCE_EXPIRING' && application
    ? `/applications/${application.id}`
    : `/pets/${pet.id}`;
};

export const notificationText = (t: TFunction<'shell'>, n: AppNotification, language?: string) => {
  const values = {
    pet: n.pet.name,
    number: n.application?.number,
    date: n.expiresAt && formatDate(n.expiresAt, language),
  };
  return {
    title: t(`notifications.types.${n.type}.title`, values),
    body: t(`notifications.types.${n.type}.body`, values),
  };
};

export const timeAgo = (t: TFunction<'shell'>, iso: string, language?: string): string => {
  const minutes = Math.floor((Date.now() - new Date(iso).getTime()) / 60_000);
  if (minutes < 1) return t('notifications.time.now');
  if (minutes < 60) return t('notifications.time.minutes', { count: minutes });
  if (minutes < 1440) return t('notifications.time.hours', { count: Math.floor(minutes / 60) });
  if (minutes < 10_080) return t('notifications.time.days', { count: Math.floor(minutes / 1440) });
  return formatDate(iso, language);
};
