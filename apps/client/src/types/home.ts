// TODO: replace with API response types when notifications exist
export type NotificationType = 'action' | 'reminder' | 'success' | 'info';

export interface HomeNotification {
  id: string;
  type: NotificationType;
  title: string;
  subtitle: string;
  route: string;
}
