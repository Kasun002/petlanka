import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { authMock, createClientAuthApp } from '../../../test/client-auth-app';
import { prismaMock } from '../../../test/prisma-mock';

describe('ClientAuthController per-IP limit', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await createClientAuthApp(2);
    prismaMock.user.upsert.mockResolvedValue({ id: 'user-1' });
    authMock.generateOtp.mockResolvedValue('123456');
    authMock.verifyOtp.mockResolvedValue(false);
  });

  afterAll(() => app.close());

  it.each([
    ['otp/request', { phone: '+94771234567' }, 201],
    ['otp/verify', { phone: '+94771234567', code: '000000' }, 401],
  ])('returns 429 on %s after the limit', async (route, body, status) => {
    const send = (): request.Test => request(app.getHttpServer()).post(`/v1/client/auth/${route}`).send(body);
    await send().expect(status);
    await send().expect(status);
    await send().expect(429);
  });
});
