import { INestApplication, VersioningType } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { ClientMeController } from './client-me.controller';
import { UsersService } from '../../users/users.service';
import { validationPipe } from '../../../validation-pipe';
import { prismaMock, prismaMockProvider } from '../../../test/prisma-mock';

const profile = { id: 'user-1', fullName: 'Kasun Perera', nic: '199512345678' };
const address = { province: 'Western', district: 'Colombo', city: 'Colombo 1' };

describe('ClientMeController', () => {
  let app: INestApplication;
  let tokenType: 'client' | 'admin';

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [ClientMeController],
      providers: [UsersService, prismaMockProvider],
    }).compile();
    app = module.createNestApplication();
    // Stands in for passport; the real JwtGuard audience check still runs.
    app.use((req: { user?: object }, _res: unknown, next: () => void) => {
      req.user = { id: 'user-1', type: tokenType };
      next();
    });
    app.enableVersioning({ type: VersioningType.URI });
    app.useGlobalPipes(validationPipe());
    await app.init();
  });

  afterAll(() => app.close());
  beforeEach(() => {
    jest.clearAllMocks();
    tokenType = 'client';
  });

  const get = (): request.Test => request(app.getHttpServer()).get('/v1/client/me');
  const patch = (body: object): request.Test =>
    request(app.getHttpServer()).patch('/v1/client/me').send(body);

  it('returns only the token owner record, without internal fields', async () => {
    prismaMock.user.findUnique.mockResolvedValue(profile);
    const res = await get().expect(200);
    expect(res.body).toEqual(profile);
    const [args] = prismaMock.user.findUnique.mock.calls[0];
    expect(args.where).toEqual({ id: 'user-1' });
    expect(Object.keys(args.select).sort()).toEqual(
      ['city', 'district', 'email', 'fullName', 'id', 'nic', 'phone', 'province', 'streetAddress'],
    );
  });

  it('returns 404 when the user is gone', async () => {
    prismaMock.user.findUnique.mockResolvedValue(null);
    await get().expect(404);
  });

  it('rejects an admin token on GET and PATCH', async () => {
    tokenType = 'admin';
    await get().expect(403);
    await patch({ fullName: 'Someone' }).expect(403);
    expect(prismaMock.user.update).not.toHaveBeenCalled();
  });

  it('updates own record and upper-cases the NIC letter', async () => {
    prismaMock.user.update.mockResolvedValue(profile);
    await patch({ fullName: 'Kasun Perera', nic: '951234567v', ...address }).expect(200);
    expect(prismaMock.user.update.mock.calls[0][0]).toMatchObject({
      where: { id: 'user-1' },
      data: { fullName: 'Kasun Perera', nic: '951234567V', ...address },
    });
  });

  it.each([
    { phone: '+94770000000' },
    { email: 'other@example.com' },
    { id: 'user-2' },
    { isVerified: true },
    { nic: 'BADNIC' },
    { nic: null },
    { fullName: 'K' },
    { streetAddress: '' },
    { fullName: '   ' },
    { fullName: ' K ' },
    { fullName: 'a'.repeat(101) },
    { streetAddress: '   ' },
    { streetAddress: 'a'.repeat(201) },
    { city: 'Colombo 1' },
    { ...address, district: 'Jaffna' },
  ])('returns 400 for %p', async (body) => {
    await patch(body).expect(400);
    expect(prismaMock.user.update).not.toHaveBeenCalled();
  });

  it('trims name and street before saving', async () => {
    prismaMock.user.update.mockResolvedValue(profile);
    await patch({ fullName: '  Kasun Perera ', streetAddress: ' 1 Test Rd  ' }).expect(200);
    expect(prismaMock.user.update.mock.calls[0][0].data).toEqual({
      fullName: 'Kasun Perera',
      streetAddress: '1 Test Rd',
    });
  });

  it('returns 409 when the NIC is already in use', async () => {
    prismaMock.user.update.mockRejectedValue({ code: 'P2002' });
    const res = await patch({ nic: '199512345678' }).expect(409);
    expect(res.body.message).toBe('NIC is already in use');
  });

  it('returns 404 when updating a missing user', async () => {
    prismaMock.user.update.mockRejectedValue({ code: 'P2025' });
    await patch({ fullName: 'Kasun' }).expect(404);
  });
});
