import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { RoleName } from '@petlanka/types';
import { createAdminApp } from '../../../test/admin-app';
import { TokenUser } from '../../../test/pets-app';
import { prismaMock } from '../../../test/prisma-mock';
import { NotificationsService } from '../../notifications/notifications.service';
import { AdminNotificationsController } from './admin-notifications.controller';

const url = '/v1/admin/notifications';
const own = {
  adminId: 'me',
  OR: [{ applicationId: null }, { application: { assigneeId: 'me' } }],
};

describe('AdminNotificationsController', () => {
  let app: INestApplication;
  const user: TokenUser = { id: 'me', type: 'admin', role: RoleName.MODERATOR };

  beforeAll(async () => {
    app = await createAdminApp(AdminNotificationsController, [NotificationsService], user);
  });
  afterAll(() => app.close());
  beforeEach(() => {
    jest.resetAllMocks();
    user.type = 'admin';
    user.role = RoleName.MODERATOR;
    prismaMock.notification.findMany.mockResolvedValue([]);
    prismaMock.notification.count.mockResolvedValue(0);
    prismaMock.notification.updateMany.mockResolvedValue({ count: 1 });
  });

  const http = (): ReturnType<typeof request> => request(app.getHttpServer());

  it('shows a reviewer only applications still assigned to them: list, count and read', async () => {
    await http().get(url).expect(200);
    await http().post(`${url}/n-1/read`).expect(204);
    await http().post(`${url}/read-all`).expect(204);
    expect(prismaMock.notification.findMany.mock.calls[0][0].where).toEqual(own);
    expect(prismaMock.notification.count.mock.calls[1][0].where).toEqual({ ...own, readAt: null });
    expect(prismaMock.notification.updateMany.mock.calls[0][0].where).toEqual({
      ...own,
      id: 'n-1',
      readAt: null,
    });
    expect(prismaMock.notification.updateMany.mock.calls[1][0].where).toEqual({
      ...own,
      readAt: null,
    });
    // expiry notices go to assigners only
    expect(prismaMock.pet.findMany).not.toHaveBeenCalled();
  });

  it('shows an assigner all of their own, and expiring licences', async () => {
    user.role = RoleName.ADMIN;
    prismaMock.pet.findMany.mockResolvedValue([]);
    await http().get(url).expect(200);
    expect(prismaMock.notification.findMany.mock.calls[0][0].where).toEqual({ adminId: 'me' });
    expect(prismaMock.pet.findMany).toHaveBeenCalled();
  });

  it('rejects a client token', async () => {
    user.type = 'client';
    await http().get(url).expect(403);
  });
});
