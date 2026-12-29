import { INestApplication, VersioningType } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { ThrottlerModule } from '@nestjs/throttler';
import request from 'supertest';
import { AuthService } from '../../auth/auth.service';
import { AdminAuthController } from './admin-auth.controller';

describe.each([
  { setting: '2', allowed: 2 },
  { setting: '', allowed: 20 },
])('AdminAuthController per-IP limit set to "$setting"', ({ setting, allowed }) => {
  let app: INestApplication;

  beforeAll(async () => {
    process.env['ADMIN_LOGIN_IP_LIMIT'] = setting;
    const module = await Test.createTestingModule({
      imports: [ThrottlerModule.forRoot([{ ttl: 60_000, limit: 1000 }])],
      controllers: [AdminAuthController],
      providers: [{ provide: AuthService, useValue: { validateAdmin: (): null => null } }],
    }).compile();
    app = module.createNestApplication();
    app.enableVersioning({ type: VersioningType.URI });
    await app.init();
  });

  afterAll(async () => {
    delete process.env['ADMIN_LOGIN_IP_LIMIT'];
    await app.close();
  });

  it('returns 429 with Retry-After once one address has tried too often', async () => {
    const send = (): request.Test =>
      request(app.getHttpServer())
        .post('/v1/admin/auth/login')
        .send({ email: 'a@petlanka.lk', password: 'password-1' });
    for (let i = 0; i < allowed; i += 1) await send().expect(401);
    const res = await send().expect(429);
    expect(res.headers['retry-after']).toBeDefined();
  });
});
