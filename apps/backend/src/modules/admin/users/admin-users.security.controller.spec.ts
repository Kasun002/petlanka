import { INestApplication } from '@nestjs/common';
import { RoleName } from '@petlanka/types';
import request from 'supertest';
import { AdminUsersService } from '../../admin-users/admin-users.service';
import { createAdminApp } from '../../../test/admin-app';
import { adminRow } from '../../../test/admin-rows';
import { TokenUser } from '../../../test/pets-app';
import { prismaMock } from '../../../test/prisma-mock';
import { AdminUsersController } from './admin-users.controller';

const NEW_USER = { email: 'n@petlanka.lk', firstName: 'N', lastName: 'P', role: 'SUPER_ADMIN' };

describe('AdminUsersController security', () => {
  let app: INestApplication;
  const user: TokenUser = { id: 'me', type: 'admin', role: RoleName.SUPER_ADMIN };

  beforeAll(async () => {
    app = await createAdminApp(AdminUsersController, [AdminUsersService], user);
  });
  afterAll(() => app.close());
  beforeEach(() => {
    jest.resetAllMocks();
    Object.assign(user, { id: 'me', type: 'admin', role: RoleName.SUPER_ADMIN });
    prismaMock.$transaction.mockImplementation((arg) =>
      Array.isArray(arg) ? Promise.all(arg) : arg(prismaMock),
    );
    prismaMock.$queryRaw.mockResolvedValue([{ id: 'me' }]);
    prismaMock.admin.findUnique.mockResolvedValue(adminRow);
    prismaMock.admin.update.mockResolvedValue(adminRow);
    prismaMock.admin.create.mockResolvedValue(adminRow);
  });

  const http = (): ReturnType<typeof request> => request(app.getHttpServer());
  // lazy: supertest must not open a request before it is awaited
  const writes: (() => request.Test)[] = [
    (): request.Test => http().post('/v1/admin/users').send(NEW_USER),
    (): request.Test => http().patch('/v1/admin/users/other').send({ role: 'SUPER_ADMIN' }),
    (): request.Test => http().post('/v1/admin/users/other/deactivate'),
    (): request.Test => http().post('/v1/admin/users/other/reactivate'),
  ];
  const expectNoWrite = (): void => {
    expect(prismaMock.admin.create).not.toHaveBeenCalled();
    expect(prismaMock.admin.update).not.toHaveBeenCalled();
    expect(prismaMock.refreshToken.updateMany).not.toHaveBeenCalled();
  };

  it.each([
    { type: 'admin', role: RoleName.ADMIN },
    { type: 'admin', role: RoleName.MODERATOR },
    { type: 'client', role: undefined },
  ] as const)('gives 403 on every route to $type $role', async (who) => {
    Object.assign(user, who);
    await http().get('/v1/admin/users').expect(403);
    for (const call of writes) await call().expect(403);
    expectNoWrite();
  });

  // another Super Admin demoted or deactivated the caller while this request was waiting
  it('writes nothing when the caller is no longer an active Super Admin', async () => {
    prismaMock.$queryRaw.mockResolvedValue([{ id: 'someone-else' }]);
    for (const call of writes) await call().expect(403);
    expectNoWrite();
  });

  it('forbids changing own role and deactivating oneself', async () => {
    prismaMock.admin.findUnique.mockResolvedValue({ ...adminRow, id: 'me', role: 'SUPER_ADMIN' });
    await http().patch('/v1/admin/users/me').send({ role: 'MODERATOR' }).expect(403);
    await http().post('/v1/admin/users/me/deactivate').expect(403);
    expectNoWrite();
    await http().patch('/v1/admin/users/me').send({ district: 'Galle' }).expect(200);
    expect(prismaMock.refreshToken.updateMany).not.toHaveBeenCalled();
  });

  it.each(['passwordHash', 'isActive', 'tokenVersion', 'id', 'email'])(
    'does not let %s be written by an edit',
    async (field) => {
      await http().patch('/v1/admin/users/other').send({ [field]: 'x' }).expect(400);
      expectNoWrite();
    },
  );

  it.each([{ role: null }, { role: 'OWNER' }, { firstName: ' ' }, { district: 'Nowhere' }])(
    'rejects the edit %p',
    async (body) => {
      await http().patch('/v1/admin/users/other').send(body).expect(400);
      expectNoWrite();
    },
  );

  it('ends every session on a role change', async () => {
    await http().patch('/v1/admin/users/other').send({ role: 'ADMIN' }).expect(200);
    expect(prismaMock.admin.update.mock.calls[0][0].data).toEqual({
      role: 'ADMIN',
      tokenVersion: { increment: 1 },
    });
    expect(prismaMock.refreshToken.updateMany).toHaveBeenCalledWith({
      where: { adminId: 'other', revokedAt: null },
      data: { revokedAt: expect.any(Date) },
    });
  });

  it('ends every session and frees open applications on deactivation', async () => {
    await http().post('/v1/admin/users/other/deactivate').expect(200);
    expect(prismaMock.admin.update.mock.calls[0][0].data).toEqual({
      isActive: false,
      tokenVersion: { increment: 1 },
    });
    expect(prismaMock.refreshToken.updateMany).toHaveBeenCalled();
    expect(prismaMock.application.updateMany).toHaveBeenCalledWith({
      where: { assigneeId: 'other', status: { in: ['PENDING', 'INFO_REQUIRED'] } },
      data: { assigneeId: null },
    });
  });
});
