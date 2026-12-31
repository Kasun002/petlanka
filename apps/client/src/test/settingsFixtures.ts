import type { AppSettings, AppNotification, NotificationList } from '@petlanka/types';

export const appSettings: AppSettings = {
  organisationName: 'PetLanka',
  supportEmail: '',
  supportPhone: '',
  officeHours: '',
  districts: ['Colombo'],
  fees: {
    ONE_YEAR: { sterilised: 1500, unsterilised: 2500 },
    THREE_YEAR: { sterilised: 4050, unsterilised: 6750 },
  },
};

export const expiring: AppNotification = {
  id: 'n1', type: 'LICENCE_EXPIRING', createdAt: new Date().toISOString(), read: false,
  application: null, pet: { id: 'p1', name: 'Rocky' }, expiresAt: '2027-01-20',
};

export const notificationList = (...data: AppNotification[]): NotificationList => ({
  data, total: data.length, page: 1, limit: 50, unread: data.filter((n) => !n.read).length,
});
