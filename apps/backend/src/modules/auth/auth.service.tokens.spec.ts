import { Test, TestingModule } from '@nestjs/testing';
import { UnauthorizedException } from '@nestjs/common';
import { createHash } from 'crypto';
import { AuthService } from './auth.service';
import { prismaMock, prismaMockProvider } from '../../test/prisma-mock';
import { jwtMock, jwtMockProvider } from '../../test/jwt-mock';

const sha = (raw: string): string => createHash('sha256').update(raw).digest('hex');

describe('AuthService tokens', () => {
  let service: AuthService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [AuthService, prismaMockProvider, jwtMockProvider],
    }).compile();
    service = module.get<AuthService>(AuthService);
    jest.clearAllMocks();
    jwtMock.verify.mockReturnValue({ use: 'refresh' });
    prismaMock.user.findUnique.mockResolvedValue({ isActive: true });
  });

  // ─── issueTokens ───────────────────────────────────────────────────────────

  describe('issueTokens', () => {
    it('returns accessToken and refreshToken strings', async () => {
      prismaMock.refreshToken.create.mockResolvedValue({});
      const tokens = await service.issueTokens('user-1', 'client');
      expect(typeof tokens.accessToken).toBe('string');
      expect(typeof tokens.refreshToken).toBe('string');
    });

    it('stores a SHA-256 hash of the refresh token, not plaintext', async () => {
      jwtMock.sign
        .mockReturnValueOnce('access.token')
        .mockReturnValueOnce('refresh.token');
      prismaMock.refreshToken.create.mockResolvedValue({});
      const tokens = await service.issueTokens('user-1', 'client');
      const storedHash: string = prismaMock.refreshToken.create.mock.calls[0][0].data.token;
      expect(storedHash).not.toBe(tokens.refreshToken);
      expect(storedHash).toBe(sha(tokens.refreshToken));
    });

    it('sets userId for client tokens', async () => {
      prismaMock.refreshToken.create.mockResolvedValue({});
      await service.issueTokens('user-1', 'client');
      const data = prismaMock.refreshToken.create.mock.calls[0][0].data;
      expect(data.userId).toBe('user-1');
      expect(data.adminId).toBeUndefined();
    });

    it('sets adminId for admin tokens', async () => {
      prismaMock.refreshToken.create.mockResolvedValue({});
      await service.issueTokens('admin-1', 'admin', 'SUPER_ADMIN');
      const data = prismaMock.refreshToken.create.mock.calls[0][0].data;
      expect(data.adminId).toBe('admin-1');
      expect(data.userId).toBeUndefined();
    });

    it('marks which token is for access and which for refresh', async () => {
      await service.issueTokens('user-1', 'client');
      expect(jwtMock.sign.mock.calls[0][0].use).toBe('access');
      expect(jwtMock.sign.mock.calls[1][0].use).toBe('refresh');
    });

    it('includes role in JWT payload for admin tokens', async () => {
      prismaMock.refreshToken.create.mockResolvedValue({});
      await service.issueTokens('admin-1', 'admin', 'SUPER_ADMIN');
      const accessPayload = jwtMock.sign.mock.calls[0][0];
      expect(accessPayload).toMatchObject({ type: 'admin', role: 'SUPER_ADMIN' });
    });

    it('does not include role for client tokens', async () => {
      prismaMock.refreshToken.create.mockResolvedValue({});
      await service.issueTokens('user-1', 'client');
      const accessPayload = jwtMock.sign.mock.calls[0][0];
      expect(accessPayload.role).toBeUndefined();
    });
  });

  // ─── refreshTokens ─────────────────────────────────────────────────────────

  describe('refreshTokens', () => {
    const makeStoredToken = (overrides: object = {}): object => ({
      id: 'rt-1',
      token: sha('old-token'),
      userId: 'user-1',
      adminId: null,
      expiresAt: new Date(Date.now() + 60_000),
      revokedAt: null,
      ...overrides,
    });

    it('issues new tokens and revokes the old refresh token', async () => {
      prismaMock.refreshToken.findUnique.mockResolvedValue(makeStoredToken());
      prismaMock.refreshToken.updateMany.mockResolvedValue({ count: 1 });
      prismaMock.refreshToken.create.mockResolvedValue({});

      const tokens = await service.refreshTokens('old-token', 'client');
      expect(typeof tokens.accessToken).toBe('string');
      expect(prismaMock.refreshToken.findUnique).toHaveBeenCalledWith({
        where: { token: sha('old-token'), revokedAt: null, expiresAt: { gt: expect.any(Date) } },
      });
      expect(prismaMock.refreshToken.updateMany).toHaveBeenCalledWith({
        where: { id: 'rt-1', revokedAt: null },
        data: { revokedAt: expect.any(Date) },
      });
    });

    // DB WHERE filters expired/revoked tokens — findUnique returns null for those cases
    it('throws UnauthorizedException when DB returns no active token (expired/revoked/missing)', async () => {
      prismaMock.refreshToken.findUnique.mockResolvedValue(null);
      await expect(service.refreshTokens('any-token', 'client')).rejects.toThrow(UnauthorizedException);
    });

    it.each(['client', 'admin'] as const)('rejects a %s access token', async (side) => {
      jwtMock.verify.mockReturnValue({ use: 'access' });
      await expect(service.refreshTokens('old-token', side)).rejects.toThrow(UnauthorizedException);
      expect(prismaMock.refreshToken.create).not.toHaveBeenCalled();
    });

    it('rejects a token that fails signature verification', async () => {
      jwtMock.verify.mockImplementationOnce(() => {
        throw new Error('invalid signature');
      });
      await expect(service.refreshTokens('forged', 'client')).rejects.toThrow(UnauthorizedException);
    });

    it('issues nothing when a parallel call revoked the token first', async () => {
      prismaMock.refreshToken.findUnique.mockResolvedValue(makeStoredToken());
      prismaMock.refreshToken.updateMany.mockResolvedValue({ count: 0 });
      await expect(service.refreshTokens('old-token', 'client')).rejects.toThrow(UnauthorizedException);
      expect(prismaMock.refreshToken.create).not.toHaveBeenCalled();
    });

    it('rejects an admin refresh token on the client side', async () => {
      prismaMock.refreshToken.findUnique.mockResolvedValue(
        makeStoredToken({ userId: null, adminId: 'admin-1' }),
      );
      await expect(service.refreshTokens('old-token', 'client')).rejects.toThrow(UnauthorizedException);
      expect(prismaMock.refreshToken.updateMany).not.toHaveBeenCalled();
    });

    it('issues tokens as admin type when record has adminId', async () => {
      prismaMock.refreshToken.findUnique.mockResolvedValue(
        makeStoredToken({ userId: null, adminId: 'admin-1' }),
      );
      prismaMock.refreshToken.updateMany.mockResolvedValue({ count: 1 });
      prismaMock.refreshToken.create.mockResolvedValue({});
      prismaMock.admin.findUnique.mockResolvedValue({ role: 'ADMIN', isActive: true, tokenVersion: 0 });
      const tokens = await service.refreshTokens('old-token', 'admin');
      expect(typeof tokens.accessToken).toBe('string');
      const payload = jwtMock.sign.mock.calls[0][0];
      expect(payload.role).toBe('ADMIN');
      expect(payload.type).toBe('admin');
      expect(payload.sub).toBe('admin-1');
    });
  });

  it.each([null, { role: 'ADMIN', isActive: false }])(
    'refuses to refresh for a missing or deactivated admin (%p)',
    async (admin) => {
      prismaMock.refreshToken.findUnique.mockResolvedValue({ id: 'rt-1', adminId: 'admin-1' });
      prismaMock.admin.findUnique.mockResolvedValue(admin);
      await expect(service.refreshTokens('old-token', 'admin')).rejects.toThrow(UnauthorizedException);
      expect(prismaMock.refreshToken.create).not.toHaveBeenCalled();
    },
  );

  it('refuses an admin refresh token from before a role change or deactivation', async () => {
    jwtMock.verify.mockReturnValue({ use: 'refresh', ver: 0 });
    prismaMock.refreshToken.findUnique.mockResolvedValue({ id: 'rt-1', adminId: 'admin-1' });
    prismaMock.admin.findUnique.mockResolvedValue({
      role: 'SUPER_ADMIN',
      isActive: true,
      tokenVersion: 1,
    });
    await expect(service.refreshTokens('old-token', 'admin')).rejects.toThrow(UnauthorizedException);
    expect(prismaMock.refreshToken.create).not.toHaveBeenCalled();
  });

  it('refuses to refresh for a deactivated client', async () => {
    prismaMock.refreshToken.findUnique.mockResolvedValue({ id: 'rt-1', userId: 'user-1' });
    prismaMock.user.findUnique.mockResolvedValue({ isActive: false });
    await expect(service.refreshTokens('old-token', 'client')).rejects.toThrow(UnauthorizedException);
    expect(prismaMock.refreshToken.create).not.toHaveBeenCalled();
  });

  it.each([
    [60_000, 1],
    [1_000, 0],
  ])('a token revoked %p ms ago ends the other sessions %p time(s)', async (age, times) => {
    prismaMock.refreshToken.findUnique
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ userId: 'user-1', revokedAt: new Date(Date.now() - age) });
    await expect(service.refreshTokens('old-token', 'client')).rejects.toThrow(UnauthorizedException);
    expect(prismaMock.refreshToken.updateMany).toHaveBeenCalledTimes(times);
  });

  // ─── revokeRefreshToken ────────────────────────────────────────────────────

  describe('revokeRefreshToken', () => {
    it('revokes exactly the presented token', async () => {
      prismaMock.refreshToken.updateMany.mockResolvedValue({ count: 1 });
      await service.revokeRefreshToken('my-token');
      expect(prismaMock.refreshToken.updateMany).toHaveBeenCalledWith({
        where: { token: sha('my-token'), revokedAt: null },
        data: { revokedAt: expect.any(Date) },
      });
    });
  });
});
