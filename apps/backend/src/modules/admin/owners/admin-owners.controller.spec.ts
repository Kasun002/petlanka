import { INestApplication } from '@nestjs/common';
import { RoleName } from '@petlanka/types';
import request from 'supertest';
import { createAdminApp } from '../../../test/admin-app';
import { TokenUser } from '../../../test/pets-app';
import { prismaMock } from '../../../test/prisma-mock';
import { OwnersService } from '../../insights/owners.service';
import { AdminOwnersController } from './admin-owners.controller';

const row = {
  id: 'user-1',
  fullName: 'Kasun Perera',
  nic: '199012345678',
  phone: '+94770000001',
  email: null,
  district: 'Colombo',
  isActive: true,
  createdAt: new Date('2026-01-10'),
  _count: { pets: 2 },
};

describe('AdminOwnersController', () => {
  let app: INestApplication;
  const user: TokenUser = { id: 'admin-1', type: 'admin', role: RoleName.ADMIN };

  beforeAll(async () => {
    app = await createAdminApp(AdminOwnersController, [OwnersService], user);
  });
  afterAll(() => app.close());
  beforeEach(() => {
    jest.clearAllMocks();
    Object.assign(user, { type: 'admin', role: RoleName.ADMIN });
    prismaMock.user.findMany.mockResolvedValue([row]);
    prismaMock.user.count.mockResolvedValue(1);
  });

  const get = (query = ''): request.Test =>
    request(app.getHttpServer()).get(`/v1/admin/owners${query}`);
  const args = (): Record<string, unknown> => prismaMock.user.findMany.mock.calls[0][0];

  it('lists registered clients with pet counts and no other fields', async () => {
    const res = await get().expect(200);
    const { _count, createdAt, ...owner } = row;
    expect(res.body).toEqual({
      data: [{ ...owner, petCount: _count.pets, registeredAt: createdAt.toISOString() }],
      total: 1,
      page: 1,
      limit: 20,
    });
    expect(args().where).toEqual({ isVerified: true });
    expect(Object.keys(args().select as object).sort()).toEqual(Object.keys(row).sort());
  });

  it('searches literally, filters and pages, counting the same rows', async () => {
    await get('?search=%20a_b%20&district=Kandy&status=INACTIVE&page=3&limit=10').expect(200);
    const contains = { contains: 'a\\_b', mode: 'insensitive' };
    expect(args()).toMatchObject({ skip: 20, take: 10 });
    expect(args().where).toEqual({
      isVerified: true,
      district: 'Kandy',
      isActive: false,
      OR: [{ fullName: contains }, { nic: contains }, { email: contains }, { phone: contains }],
    });
    expect(prismaMock.user.count).toHaveBeenCalledWith({ where: args().where });
  });

  it.each(['?district=Paris', '?status=PENDING', '?limit=500', '?page=0', '?x=1'])(
    'returns 400 for %s',
    async (query) => {
      await get(query).expect(400);
    },
  );

  it.each([
    ['a reviewer', { role: RoleName.MODERATOR }],
    ['a client', { type: 'client' as const }],
  ])('is 403 for %s', async (_, change) => {
    Object.assign(user, change);
    await get().expect(403);
    expect(prismaMock.user.findMany).not.toHaveBeenCalled();
  });
});
