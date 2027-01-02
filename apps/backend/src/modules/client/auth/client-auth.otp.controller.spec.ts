import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { authMock, createClientAuthApp } from '../../../test/client-auth-app';
import { prismaMock } from '../../../test/prisma-mock';

describe('ClientAuthController OTP', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await createClientAuthApp();
  });

  afterAll(() => app.close());
  afterEach(() => jest.clearAllMocks());

  // ─── POST /v1/client/auth/otp/request ──────────────────────────────────────

  describe('POST /v1/client/auth/otp/request', () => {
    it('returns 201 with message and expiresInSeconds', async () => {
      prismaMock.user.upsert.mockResolvedValue({ id: 'user-1' });
      authMock.generateOtp.mockResolvedValue('123456');

      const res = await request(app.getHttpServer())
        .post('/v1/client/auth/otp/request')
        .send({ phone: '+94771234567' })
        .expect(201);

      expect(res.body).toMatchObject({ message: 'OTP sent', expiresInSeconds: 300 });
    });

    it.each([
      {},
      { phone: '' },
      { email: null },
      { phone: null, email: 'a@petlanka.lk' },
      { phone: '+94771234567', email: 'a@petlanka.lk' },
    ])('returns 400 for %p without touching users', async (body) => {
      await request(app.getHttpServer()).post('/v1/client/auth/otp/request').send(body).expect(400);
      expect(prismaMock.user.upsert).not.toHaveBeenCalled();
    });
  });

  it.each([
    [{ phone: '0771234567' }, { phone: '+94771234567' }],
    [{ phone: '94771234567' }, { phone: '+94771234567' }],
    [{ email: 'A.Person@PetLanka.lk' }, { email: 'a.person@petlanka.lk' }],
  ])('treats %p as %p', async (body, where) => {
    prismaMock.user.upsert.mockResolvedValue({ id: 'user-1' });
    await request(app.getHttpServer()).post('/v1/client/auth/otp/request').send(body).expect(201);
    expect(prismaMock.user.upsert).toHaveBeenCalledWith({ where, create: where, update: {} });
  });

  it('sends and logs no code in production', async () => {
    const env = process.env['NODE_ENV'];
    process.env['NODE_ENV'] = 'production';
    try {
      await request(app.getHttpServer())
        .post('/v1/client/auth/otp/request')
        .send({ phone: '+94771234567' })
        .expect(503);
    } finally {
      process.env['NODE_ENV'] = env;
    }
    expect(authMock.generateOtp).not.toHaveBeenCalled();
  });

  // ─── POST /v1/client/auth/otp/verify ───────────────────────────────────────

  describe('POST /v1/client/auth/otp/verify', () => {
    it('returns 201 with tokens and isNewUser=true for new user', async () => {
      authMock.verifyOtp.mockResolvedValue(true);
      prismaMock.user.findUnique.mockResolvedValue({ id: 'user-1', fullName: null });
      authMock.issueTokens.mockResolvedValue({
        accessToken: 'acc',
        refreshToken: 'ref',
        expiresIn: 900,
      });

      const res = await request(app.getHttpServer())
        .post('/v1/client/auth/otp/verify')
        .send({ phone: '+94771234567', code: '123456' })
        .expect(201);

      expect(res.body).toMatchObject({ accessToken: 'acc', isNewUser: true });
    });

    it('returns 201 with isNewUser=false for returning user', async () => {
      authMock.verifyOtp.mockResolvedValue(true);
      prismaMock.user.findUnique.mockResolvedValue({ id: 'user-1', fullName: 'Kasun Perera' });
      authMock.issueTokens.mockResolvedValue({
        accessToken: 'acc',
        refreshToken: 'ref',
        expiresIn: 900,
      });

      const res = await request(app.getHttpServer())
        .post('/v1/client/auth/otp/verify')
        .send({ phone: '+94771234567', code: '123456' })
        .expect(201);

      expect(res.body.isNewUser).toBe(false);
    });

    it('returns 401 for invalid OTP code', async () => {
      authMock.verifyOtp.mockResolvedValue(false);

      await request(app.getHttpServer())
        .post('/v1/client/auth/otp/verify')
        .send({ phone: '+94771234567', code: '000000' })
        .expect(401);
    });

    it.each([
      {},
      { phone: '' },
      { email: null },
      { phone: '+94771234567', email: 'a@petlanka.lk' },
    ])('returns 400 and issues no tokens for %p', async (identifier) => {
      authMock.verifyOtp.mockResolvedValue(true);
      await request(app.getHttpServer())
        .post('/v1/client/auth/otp/verify')
        .send({ ...identifier, code: '123456' })
        .expect(400);
      expect(authMock.issueTokens).not.toHaveBeenCalled();
    });

    it('returns 400 when code is not 6 digits', async () => {
      await request(app.getHttpServer())
        .post('/v1/client/auth/otp/verify')
        .send({ phone: '+94771234567', code: '12' })
        .expect(400);
    });
  });
});
