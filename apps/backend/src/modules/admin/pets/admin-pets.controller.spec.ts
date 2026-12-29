import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { RoleName } from '@petlanka/types';
import { AdminPetsController } from './admin-pets.controller';
import { createPetsApp, petRow, TokenUser } from '../../../test/pets-app';
import { prismaMock } from '../../../test/prisma-mock';

describe('AdminPetsController', () => {
  let app: INestApplication;
  const user: TokenUser = { id: 'admin-1', type: 'admin', role: RoleName.MODERATOR };

  beforeAll(async () => {
    app = await createPetsApp(AdminPetsController, user);
  });
  afterAll(() => app.close());
  beforeEach(() => {
    jest.clearAllMocks();
    Object.assign(user, { type: 'admin', role: RoleName.MODERATOR });
    prismaMock.pet.findMany.mockResolvedValue([petRow]);
    prismaMock.pet.count.mockResolvedValue(1);
    prismaMock.pet.findFirst.mockResolvedValue(petRow);
  });

  const get = (url: string): request.Test =>
    request(app.getHttpServer()).get(`/v1/admin/pets${url}`);
  const where = (): unknown => prismaMock.pet.findMany.mock.calls[0][0].where;

  it('lists all pets with their owner', async () => {
    const res = await get('').expect(200);
    expect(res.body.data[0]).toMatchObject({
      owner: { id: 'user-1', fullName: 'Kasun Perera' },
      registeredAt: '2024-01-10T00:00:00.000Z',
      district: 'Colombo',
    });
    expect(where()).toEqual({});
  });

  it('searches name, owner, microchip and licence number', async () => {
    await get('?search=%20sim%20').expect(200);
    const contains = { contains: 'sim', mode: 'insensitive' };
    expect(where()).toEqual({
      OR: [
        { name: contains },
        { microchip: contains },
        { licenceNumber: contains },
        { owner: { fullName: contains } },
      ],
    });
  });

  it.each([
    ['%', '\\%'],
    ['_', '\\_'],
    ['\\', '\\\\'],
    ['a_b%c\\', 'a\\_b\\%c\\\\'],
  ])('searches %s literally', async (search, escaped) => {
    await get(`?search=${encodeURIComponent(search)}`).expect(200);
    expect(where()).toMatchObject({ OR: [{ name: { contains: escaped } }, {}, {}, {}] });
  });

  it('combines filters and counts with the same condition', async () => {
    await get('?species=Cat&district=Kandy&status=PENDING&page=2&limit=10').expect(200);
    expect(where()).toEqual({ species: 'Cat', district: 'Kandy', licenceExpiresAt: null });
    expect(prismaMock.pet.count).toHaveBeenCalledWith({ where: where() });
    expect(prismaMock.pet.findMany.mock.calls[0][0]).toMatchObject({ skip: 10, take: 10 });
  });

  it.each(['?species=', '?status=INACTIVE', '?district=Paris', '?limit=500', '?x=1'])(
    'returns 400 for %s',
    async (url) => {
      await get(url).expect(400);
    },
  );

  it('reads any pet, 404 when missing', async () => {
    const res = await get('/pet-1').expect(200);
    expect(res.body.owner.id).toBe('user-1');
    prismaMock.pet.findFirst.mockResolvedValue(null);
    await get('/nope').expect(404);
  });

  it('rejects client tokens and admin tokens without a role', async () => {
    user.type = 'client';
    await get('').expect(403);
    await get('/pet-1').expect(403);
    Object.assign(user, { type: 'admin', role: undefined });
    await get('').expect(403);
    expect(prismaMock.pet.findMany).not.toHaveBeenCalled();
  });
});
