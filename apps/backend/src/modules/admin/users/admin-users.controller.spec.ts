import { INestApplication } from '@nestjs/common';
import { RoleName } from '@petlanka/types';
import * as bcrypt from 'bcryptjs';
import request from 'supertest';
import { AdminUsersService } from '../../admin-users/admin-users.service';
import { createAdminApp } from '../../../test/admin-app';
import { adminRow } from '../../../test/admin-rows';
import { prismaMock } from '../../../test/prisma-mock';
import { AdminUsersController } from './admin-users.controller';

describe('AdminUsersController', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await createAdminApp(AdminUsersController, [AdminUsersService], {
      id: 'me',
      type: 'admin',
      role: RoleName.SUPER_ADMIN,
    });
  });
  afterAll(() => app.close());
  beforeEach(() => {
    jest.resetAllMocks();
    prismaMock.$transaction.mockImplementation((arg) =>
      Array.isArray(arg) ? Promise.all(arg) : arg(prismaMock),
    );
    prismaMock.$queryRaw.mockResolvedValue([{ id: 'me' }]);
    prismaMock.admin.findMany.mockResolvedValue([adminRow]);
    prismaMock.admin.count.mockResolvedValue(1);
    prismaMock.admin.create.mockResolvedValue(adminRow);
  });

  const http = (): ReturnType<typeof request> => request(app.getHttpServer());
  const body = {
    email: ' Dilani@PetLanka.lk ',
    firstName: 'Dilani',
    lastName: 'Abey',
    role: 'MODERATOR',
    district: 'Galle',
  };

  it('lists with filters and never selects the password hash', async () => {
    const res = await http()
      .get('/v1/admin/users?role=MODERATOR&district=Galle&status=ACTIVE&search=dil%20abe&limit=5')
      .expect(200);
    expect(res.body).toMatchObject({ total: 1, page: 1, limit: 5, data: [{ id: 'other' }] });
    const { where, select } = prismaMock.admin.findMany.mock.calls[0][0];
    expect(where).toMatchObject({ role: 'MODERATOR', district: 'Galle', isActive: true });
    expect(where.AND).toHaveLength(2);
    expect(select.passwordHash).toBeUndefined();
  });

  it.each(['?limit=51', '?role=X', '?status=X', '?x=1'])('rejects %s', async (query) => {
    await http().get(`/v1/admin/users${query}`).expect(400);
  });

  it('creates a user with a generated password, returned once and stored hashed', async () => {
    const res = await http().post('/v1/admin/users').send(body).expect(201);
    const { data } = prismaMock.admin.create.mock.calls[0][0];
    expect(data.email).toBe('dilani@petlanka.lk');
    expect(res.body.initialPassword.length).toBeGreaterThanOrEqual(16);
    expect(await bcrypt.compare(res.body.initialPassword, data.passwordHash)).toBe(true);
    expect(res.body.user.passwordHash).toBeUndefined();
    expect(res.headers['cache-control']).toBe('no-store');
    await http().post('/v1/admin/users').send(body).expect(201);
    expect(prismaMock.admin.create.mock.calls[1][0].data.passwordHash).not.toBe(data.passwordHash);
  });

  it('gives 409 for a used email and 400 for bad input', async () => {
    prismaMock.admin.create.mockRejectedValue({ code: 'P2002' });
    await http().post('/v1/admin/users').send(body).expect(409);
    await http().post('/v1/admin/users').send({ ...body, email: 'nope' }).expect(400);
    await http().post('/v1/admin/users').send({ ...body, password: 'chosen-by-me' }).expect(400);
  });

  it('gives 404 for an unknown user', async () => {
    prismaMock.admin.findUnique.mockResolvedValue(null);
    await http().patch('/v1/admin/users/nope').send({ district: null }).expect(404);
    await http().post('/v1/admin/users/nope/deactivate').expect(404);
    await http().post('/v1/admin/users/nope/reactivate').expect(404);
  });
});
