import type { NotificationDto } from '@petlanka/types';
import api from './client';

export const listNotifications = () =>
  api.get<NotificationDto[]>('/v1/client/notifications').then((r) => r.data);

export const markAllRead = () =>
  api.patch('/v1/client/notifications/read-all').then(() => undefined);

export const markOneRead = (id: string) =>
  api.patch(`/v1/client/notifications/${id}/read`).then(() => undefined);
