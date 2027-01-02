import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtPayload, RoleName } from '@petlanka/types';
import { PrismaService } from '../../../prisma/prisma.service';
import { prismaMock } from '../../../test/prisma-mock';
import { JwtStrategy } from './jwt.strategy';

// Nest's mixin normally supplies passport-jwt's verify callback; it is stubbed here.
jest.mock('passport-jwt', () => ({
  ExtractJwt: { fromAuthHeaderAsBearerToken: jest.fn() },
  Strategy: class {},
}));

describe('JwtStrategy', () => {
  const strategy = new JwtStrategy(
    { getOrThrow: () => 'test-secret' } as unknown as ConfigService,
    prismaMock as unknown as PrismaService,
  );

  beforeEach(() => prismaMock.user.findUnique.mockResolvedValue({ isActive: true }));

  it.each([null, { isActive: false }])('rejects a client whose account is %p', async (user) => {
    prismaMock.user.findUnique.mockResolvedValue(user);
    await expect(strategy.validate({ sub: 'u1', type: 'client', use: 'access' })).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it('accepts an access token', async () => {
    await expect(
      strategy.validate({ sub: 'u1', type: 'client', use: 'access' }),
    ).resolves.toMatchObject({
      id: 'u1',
      type: 'client',
    });
  });

  describe('admin tokens (immediate revocation)', () => {
    const token: JwtPayload = {
      sub: 'a1',
      type: 'admin',
      role: RoleName.SUPER_ADMIN,
      use: 'access',
      ver: 2,
    };
    const row = { role: 'MODERATOR', isActive: true, tokenVersion: 2 };

    it('takes the role from the database, not from the token', async () => {
      prismaMock.admin.findUnique.mockResolvedValue(row);
      await expect(strategy.validate(token)).resolves.toEqual({
        id: 'a1',
        type: 'admin',
        role: 'MODERATOR',
      });
    });

    it.each([null, { ...row, isActive: false }, { ...row, tokenVersion: 3 }])(
      'rejects when the account is %p',
      async (admin) => {
        prismaMock.admin.findUnique.mockResolvedValue(admin);
        await expect(strategy.validate(token)).rejects.toThrow(UnauthorizedException);
      },
    );

    it('keeps tokens issued before versions existed working', async () => {
      prismaMock.admin.findUnique.mockResolvedValue({ ...row, tokenVersion: 0 });
      await expect(strategy.validate({ ...token, ver: undefined })).resolves.toBeDefined();
    });
  });

  it.each([
    { sub: 'u1', type: 'client', use: 'refresh' },
    { sub: 'a1', type: 'admin', use: 'refresh' },
    { sub: 'u1', type: 'client' },
    { type: 'client', use: 'access' },
  ])('rejects %p', async (payload) => {
    await expect(strategy.validate(payload as JwtPayload)).rejects.toThrow(UnauthorizedException);
  });
});
