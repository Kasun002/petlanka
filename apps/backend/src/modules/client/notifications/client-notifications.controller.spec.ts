import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createAdminApp } from '../../../test/admin-app';
import { TokenUser } from '../../../test/pets-app';
import { prismaMock } from '../../../test/prisma-mock';
import { NotificationsService } from '../../notifications/notifications.service';
import { ClientNotificationsController } from './client-notifications.controller';

const row = {
  id: 'n-1',
  type: 'LICENCE_EXPIRING',
  createdAt: new Date('2026-05-01T04:00:00Z'),
  readAt: null,
  application: null,
  pet: { id: 'pet-1', name: 'Simba', licenceExpiresAt: new Date('2026-05-20') },
};
const url = '/v1/client/notifications';

describe('ClientNotificationsController', () => {
  let app: INestApplication;
  const user: TokenUser = { id: 'user-1', type: 'client' };

  beforeAll(async () => {
    app = await createAdminApp(ClientNotificationsController, [NotificationsService], user);
  });
  afterAll(() => app.close());
  beforeEach(() => {
    jest.resetAllMocks();
    user.type = 'client';
    prismaMock.notification.findMany.mockResolvedValue([row]);
    prismaMock.notification.count.mockResolvedValueOnce(1).mockResolvedValueOnce(1);
    prismaMock.pet.findMany.mockResolvedValue([]);
  });

  const http = (): ReturnType<typeof request> => request(app.getHttpServer());

  it('lists only their own, with the unread count', async () => {
    const res = await http().get(`${url}?page=2&limit=5`).expect(200);
    expect(res.body).toEqual({
      data: [
        {
          id: 'n-1',
          type: 'LICENCE_EXPIRING',
          createdAt: '2026-05-01T04:00:00.000Z',
          read: false,
          application: null,
          pet: { id: 'pet-1', name: 'Simba' },
          expiresAt: '2026-05-20',
        },
      ],
      total: 1,
      unread: 1,
      page: 2,
      limit: 5,
    });
    const args = prismaMock.notification.findMany.mock.calls[0][0];
    expect(args).toMatchObject({ where: { userId: 'user-1' }, skip: 5, take: 5 });
    expect(prismaMock.notification.count.mock.calls[1][0].where).toEqual({
      userId: 'user-1',
      readAt: null,
    });
  });

  it('records expiring licences of their own pets once', async () => {
    prismaMock.pet.findMany.mockResolvedValue([
      { id: 'pet-1', licenceExpiresAt: new Date('2026-05-20') },
    ]);
    await http().get(url).expect(200);
    expect(prismaMock.pet.findMany.mock.calls[0][0].where).toMatchObject({ ownerId: 'user-1' });
    expect(prismaMock.notification.createMany.mock.calls[0][0]).toEqual({
      data: [
        {
          userId: 'user-1',
          type: 'LICENCE_EXPIRING',
          petId: 'pet-1',
          dedupeKey: 'LICENCE_EXPIRING:pet-1:2026-05-20:user-1',
        },
      ],
      skipDuplicates: true,
    });
  });

  it('marks their own as read', async () => {
    prismaMock.notification.updateMany.mockResolvedValue({ count: 1 });
    await http().post(`${url}/n-1/read`).expect(204);
    expect(prismaMock.notification.updateMany.mock.calls[0][0].where).toEqual({
      id: 'n-1',
      userId: 'user-1',
      readAt: null,
    });
  });

  it("answers 404 for someone else's, and 204 when already read", async () => {
    prismaMock.notification.updateMany.mockResolvedValue({ count: 0 });
    prismaMock.notification.findFirst.mockResolvedValueOnce(null).mockResolvedValue({ id: 'n-1' });
    await http().post(`${url}/n-9/read`).expect(404);
    await http().post(`${url}/n-1/read`).expect(204);
    expect(prismaMock.notification.findFirst.mock.calls[0][0].where).toEqual({
      id: 'n-9',
      userId: 'user-1',
    });
  });

  it('marks all of their own as read', async () => {
    await http().post(`${url}/read-all`).expect(204);
    expect(prismaMock.notification.updateMany.mock.calls[0][0].where).toEqual({
      userId: 'user-1',
      readAt: null,
    });
  });

  it('validates paging and rejects an admin token', async () => {
    await http().get(`${url}?limit=500`).expect(400);
    await http().get(`${url}?userId=user-2`).expect(400);
    user.type = 'admin';
    await http().get(url).expect(403);
    await http().post(`${url}/read-all`).expect(403);
    expect(prismaMock.notification.updateMany).not.toHaveBeenCalled();
  });
});
