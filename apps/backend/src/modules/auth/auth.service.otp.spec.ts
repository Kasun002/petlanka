import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { AuthService } from './auth.service';
import { hashOtp } from './otp-hash';
import { prismaMock, prismaMockProvider } from '../../test/prisma-mock';
import { jwtMockProvider } from '../../test/jwt-mock';

describe('AuthService OTP and admin credentials', () => {
  let service: AuthService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [AuthService, prismaMockProvider, jwtMockProvider],
    }).compile();
    service = module.get<AuthService>(AuthService);
    jest.clearAllMocks();
  });

  // ─── generateOtp ───────────────────────────────────────────────────────────

  describe('generateOtp', () => {
    it('returns a 6-digit numeric string', async () => {
      prismaMock.otpCode.create.mockResolvedValue({});
      const code = await service.generateOtp('user-1');
      expect(code).toMatch(/^\d{6}$/);
    });

    it('stores a keyed hash, not plaintext', async () => {
      prismaMock.otpCode.create.mockResolvedValue({});
      const code = await service.generateOtp('user-1');
      const stored: string = prismaMock.otpCode.create.mock.calls[0][0].data.code;
      expect(stored).not.toBe(code);
      expect(stored).toBe(hashOtp(code));
    });

    it('sets expiresAt ~5 minutes from now', async () => {
      prismaMock.otpCode.create.mockResolvedValue({});
      const before = Date.now();
      await service.generateOtp('user-1');
      const expiresAt: Date = prismaMock.otpCode.create.mock.calls[0][0].data.expiresAt;
      expect(expiresAt.getTime()).toBeGreaterThanOrEqual(before + 4 * 60 * 1000);
      expect(expiresAt.getTime()).toBeLessThanOrEqual(before + 6 * 60 * 1000);
    });

    it('links OTP to the given userId', async () => {
      prismaMock.otpCode.create.mockResolvedValue({});
      await service.generateOtp('user-42');
      expect(prismaMock.otpCode.create.mock.calls[0][0].data.userId).toBe('user-42');
    });
  });

  // ─── verifyOtp ─────────────────────────────────────────────────────────────

  describe('verifyOtp', () => {
    const makeOtp = (overrides: object = {}): object => ({
      id: 'otp-1',
      code: hashOtp('123456'),
      expiresAt: new Date(Date.now() + 60_000),
      usedAt: null,
      ...overrides,
    });

    beforeEach(() => prismaMock.otpCode.updateMany.mockResolvedValue({ count: 1 }));

    it('returns true and marks OTP used for a valid code', async () => {
      prismaMock.otpCode.findFirst.mockResolvedValue(makeOtp());
      prismaMock.otpCode.update.mockResolvedValue({});
      const result = await service.verifyOtp({ phone: '+94771234567' }, '123456');
      expect(result).toBe(true);
      expect(prismaMock.otpCode.update).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: 'otp-1' } }),
      );
    });

    it('returns false for wrong code', async () => {
      prismaMock.otpCode.findFirst.mockResolvedValue(makeOtp());
      const result = await service.verifyOtp({ phone: '+94771234567' }, '000000');
      expect(result).toBe(false);
      expect(prismaMock.otpCode.update).not.toHaveBeenCalled();
    });

    it('returns false for expired OTP', async () => {
      // DB WHERE filters expiresAt > now, so findFirst returns null for expired records
      prismaMock.otpCode.findFirst.mockResolvedValue(null);
      const result = await service.verifyOtp({ phone: '+94771234567' }, '123456');
      expect(result).toBe(false);
    });

    it('returns false for already-used OTP', async () => {
      // DB WHERE filters usedAt: null, so findFirst returns null for used records
      prismaMock.otpCode.findFirst.mockResolvedValue(null);
      const result = await service.verifyOtp({ phone: '+94771234567' }, '123456');
      expect(result).toBe(false);
    });

    it('returns false when no OTP record found', async () => {
      prismaMock.otpCode.findFirst.mockResolvedValue(null);
      const result = await service.verifyOtp({ phone: '+94771234567' }, '123456');
      expect(result).toBe(false);
    });

    it('resolves OTP by email when phone is not provided', async () => {
      prismaMock.otpCode.findFirst.mockResolvedValue(makeOtp());
      prismaMock.otpCode.update.mockResolvedValue({});
      const result = await service.verifyOtp({ email: 'user@petlanka.lk' }, '123456');
      expect(result).toBe(true);
    });
  });

  describe('verifyOtp without a single identifier', () => {
    it.each([
      {},
      { phone: '' },
      { email: null as unknown as string },
      { phone: undefined, email: undefined },
      { phone: '+94771234567', email: 'a@petlanka.lk' },
    ])('rejects %p without querying', async (identifier) => {
      await expect(service.verifyOtp(identifier, '123456')).rejects.toThrow(BadRequestException);
      expect(prismaMock.otpCode.findFirst).not.toHaveBeenCalled();
    });
  });

  // ─── validateAdmin ─────────────────────────────────────────────────────────

  describe('validateAdmin', () => {
    const passwordHash = bcrypt.hashSync('correct-pass', 10);
    const makeAdmin = (overrides: object = {}): object => ({
      id: 'admin-1',
      email: 'admin@petlanka.lk',
      passwordHash,
      isActive: true,
      role: 'SUPER_ADMIN',
      ...overrides,
    });

    it('returns admin object on valid credentials', async () => {
      prismaMock.admin.findUnique.mockResolvedValue(makeAdmin());
      const result = await service.validateAdmin('admin@petlanka.lk', 'correct-pass');
      expect(result).not.toBeNull();
      expect(result!.id).toBe('admin-1');
    });

    it('returns null for wrong password', async () => {
      prismaMock.admin.findUnique.mockResolvedValue(makeAdmin());
      const result = await service.validateAdmin('admin@petlanka.lk', 'wrong-pass');
      expect(result).toBeNull();
    });

    it('returns null for non-existent email', async () => {
      prismaMock.admin.findUnique.mockResolvedValue(null);
      const result = await service.validateAdmin('nobody@petlanka.lk', 'any');
      expect(result).toBeNull();
    });

    it('returns null for inactive admin', async () => {
      prismaMock.admin.findUnique.mockResolvedValue(makeAdmin({ isActive: false }));
      const result = await service.validateAdmin('admin@petlanka.lk', 'correct-pass');
      expect(result).toBeNull();
    });
  });
});
