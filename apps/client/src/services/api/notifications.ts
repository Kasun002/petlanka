import type { NotificationList, PageQuery } from '@petlanka/types';
import api from './client';

export const getNotifications = (params: PageQuery) =>
  api.get<NotificationList>('/v1/client/notifications', { params }).then((r) => r.data);

export const markNotificationRead = (id: string) =>
  api.post<void>(`/v1/client/notifications/${encodeURIComponent(id)}/read`);

export const markAllNotificationsRead = () => api.post<void>('/v1/client/notifications/read-all');
