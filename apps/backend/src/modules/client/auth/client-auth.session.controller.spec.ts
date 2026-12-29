import { INestApplication, UnauthorizedException } from '@nestjs/common';
import request from 'supertest';
import { authMock, createClientAuthApp, mockJwtGuard } from '../../../test/client-auth-app';
import { prismaMock } from '../../../test/prisma-mock';

describe('ClientAuthController session', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await createClientAuthApp();
  });

  afterAll(() => app.close());
  afterEach(() => jest.clearAllMocks());

  // ─── POST /v1/client/auth/register ─────────────────────────────────────────

  describe('POST /v1/client/auth/register', () => {
    const validBody = {
      fullName: 'Kasun Perera',
      nic: '199512345678',
      province: 'Western',
      district: 'Colombo',
      city: 'Colombo 1',
      streetAddress: 'No. 45, Galle Road',
    };

    it('returns 201 with updated user when authenticated', async () => {
      prismaMock.user.update.mockResolvedValue({ id: 'user-1', fullName: 'Kasun Perera' });

      const res = await request(app.getHttpServer())
        .post('/v1/client/auth/register')
        .set('Authorization', 'Bearer mock.jwt.token')
        .send(validBody)
        .expect(201);

      expect(res.body).toMatchObject({ fullName: 'Kasun Perera' });
    });

    it.each(['phone', 'email'])('returns 400 when %s is sent', async (field) => {
      await request(app.getHttpServer())
        .post('/v1/client/auth/register')
        .send({ ...validBody, [field]: '+94770000000' })
        .expect(400);
      expect(prismaMock.user.update).not.toHaveBeenCalled();
    });

    it.each([
      { fullName: '   ' },
      { streetAddress: '   ' },
      { fullName: 'a'.repeat(101) },
    ])('returns 400 for %p', async (bad) => {
      await request(app.getHttpServer())
        .post('/v1/client/auth/register')
        .send({ ...validBody, ...bad })
        .expect(400);
    });

    it('returns 409 when the NIC is already in use', async () => {
      prismaMock.user.update.mockRejectedValue({ code: 'P2002' });
      await request(app.getHttpServer())
        .post('/v1/client/auth/register')
        .send(validBody)
        .expect(409);
    });

    it('returns 403 when guard blocks the request', async () => {
      mockJwtGuard.canActivate.mockReturnValueOnce(false);

      await request(app.getHttpServer())
        .post('/v1/client/auth/register')
        .send(validBody)
        .expect(403);
    });

    it('returns 400 when fullName is missing', async () => {
      const body = { ...validBody, fullName: undefined };
      await request(app.getHttpServer())
        .post('/v1/client/auth/register')
        .set('Authorization', 'Bearer mock.jwt.token')
        .send(body)
        .expect(400);
    });

    it('returns 400 when NIC format is invalid', async () => {
      await request(app.getHttpServer())
        .post('/v1/client/auth/register')
        .set('Authorization', 'Bearer mock.jwt.token')
        .send({ ...validBody, nic: 'BADNIC' })
        .expect(400);
    });
  });

  // ─── POST /v1/client/auth/refresh ──────────────────────────────────────────

  describe('POST /v1/client/auth/refresh', () => {
    it('returns 201 with new tokens', async () => {
      authMock.refreshTokens.mockResolvedValue({
        accessToken: 'new-acc',
        refreshToken: 'new-ref',
        expiresIn: 900,
      });

      const res = await request(app.getHttpServer())
        .post('/v1/client/auth/refresh')
        .send({ refreshToken: 'old-token' })
        .expect(201);

      expect(res.body).toMatchObject({ accessToken: 'new-acc' });
    });

    it('returns 401 when refresh token is invalid', async () => {
      authMock.refreshTokens.mockRejectedValue(new UnauthorizedException());

      await request(app.getHttpServer())
        .post('/v1/client/auth/refresh')
        .send({ refreshToken: 'bad-token' })
        .expect(401);
    });
  });

  // ─── POST /v1/client/auth/logout ───────────────────────────────────────────

  describe('POST /v1/client/auth/logout', () => {
    it('returns 200 and revokes token when authenticated', async () => {
      authMock.revokeRefreshToken.mockResolvedValue(undefined);

      await request(app.getHttpServer())
        .post('/v1/client/auth/logout')
        .set('Authorization', 'Bearer mock.jwt.token')
        .send({ refreshToken: 'some-token' })
        .expect(200);

      expect(authMock.revokeRefreshToken).toHaveBeenCalledWith('some-token');
    });
  });
});
