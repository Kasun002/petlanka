import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { ClientPetsController } from './client-pets.controller';
import { createPetsApp, petRow, TokenUser } from '../../../test/pets-app';
import { prismaMock } from '../../../test/prisma-mock';

describe('ClientPetsController', () => {
  let app: INestApplication;
  // What PET_SELECT returns: no owner, no createdAt
  const ownRow = { ...petRow, owner: undefined, createdAt: undefined };
  const user: TokenUser = { id: 'user-1', type: 'client' };

  beforeAll(async () => {
    app = await createPetsApp(ClientPetsController, user);
  });
  afterAll(() => app.close());
  beforeEach(() => {
    jest.clearAllMocks();
    user.type = 'client';
    prismaMock.pet.findMany.mockResolvedValue([ownRow]);
    prismaMock.pet.count.mockResolvedValue(21);
    prismaMock.pet.findFirst.mockResolvedValue(ownRow);
  });

  const get = (url: string): request.Test =>
    request(app.getHttpServer()).get(`/v1/client/pets${url}`);

  it('lists only the token owner pets, paginated, without owner data', async () => {
    const res = await get('?page=2&limit=10').expect(200);
    expect(res.body).toMatchObject({ total: 21, page: 2, limit: 10 });
    expect(res.body.data[0]).toMatchObject({
      id: 'pet-1',
      dob: '2020-03-15',
      licenceExpiresAt: '2000-01-31',
      status: 'EXPIRED',
    });
    const args = prismaMock.pet.findMany.mock.calls[0][0];
    expect(args.select).not.toHaveProperty('owner');
    expect(args).toMatchObject({ where: { ownerId: 'user-1' }, skip: 10, take: 10 });
    expect(prismaMock.pet.count).toHaveBeenCalledWith({ where: { ownerId: 'user-1' } });
  });

  it('returns an empty page when there are no pets', async () => {
    prismaMock.pet.findMany.mockResolvedValue([]);
    prismaMock.pet.count.mockResolvedValue(0);
    const res = await get('').expect(200);
    expect(res.body).toEqual({ data: [], total: 0, page: 1, limit: 20 });
  });

  it('reads one pet by id and owner together', async () => {
    const res = await get('/pet-1').expect(200);
    expect(res.body.name).toBe('Simba');
    expect(prismaMock.pet.findFirst.mock.calls[0][0].select).not.toHaveProperty('owner');
    expect(prismaMock.pet.findFirst.mock.calls[0][0].where).toEqual({
      id: 'pet-1',
      ownerId: 'user-1',
    });
  });

  it("returns 404 for someone else's or a missing pet", async () => {
    prismaMock.pet.findFirst.mockResolvedValue(null);
    await get('/pet-2').expect(404);
  });

  it.each(['?limit=51', '?page=0', '?page=x', '?ownerId=user-2', `/${'a'.repeat(65)}`])(
    'returns 400 for %s',
    async (url) => {
      await get(url).expect(400);
      expect(prismaMock.pet.findMany).not.toHaveBeenCalled();
    },
  );

  it('rejects an admin token', async () => {
    user.type = 'admin';
    await get('').expect(403);
    await get('/pet-1').expect(403);
    expect(prismaMock.pet.findFirst).not.toHaveBeenCalled();
  });
});
