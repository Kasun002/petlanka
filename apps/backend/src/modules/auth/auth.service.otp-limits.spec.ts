import { Test } from '@nestjs/testing';
import { HttpStatus } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { AuthService } from './auth.service';
import { prismaMock, prismaMockProvider } from '../../test/prisma-mock';
import { jwtMockProvider } from '../../test/jwt-mock';

const phone = { phone: '+94771234567' };
const tooMany = { status: HttpStatus.TOO_MANY_REQUESTS };

describe('AuthService OTP limits', () => {
  let service: AuthService;
  const otp = { id: 'otp-1', code: bcrypt.hashSync('123456', 4) };

  beforeEach(async () => {
    const module = await Test.createTestingModule({
      providers: [AuthService, prismaMockProvider, jwtMockProvider],
    }).compile();
    service = module.get(AuthService);
    jest.clearAllMocks();
    prismaMock.otpCode.findFirst.mockResolvedValue(otp);
    prismaMock.otpCode.updateMany.mockResolvedValue({ count: 1 });
    prismaMock.otpCode.count.mockResolvedValue(0);
  });

  it('counts the attempt, capped at 5, before comparing the code', async () => {
    expect(await service.verifyOtp(phone, '000000')).toBe(false);
    expect(prismaMock.otpCode.updateMany).toHaveBeenCalledWith({
      where: { id: 'otp-1', usedAt: null, attempts: { lt: 5 } },
      data: { attempts: { increment: 1 } },
    });
  });

  it('rejects the right code with 429 once the attempts are used up', async () => {
    prismaMock.otpCode.updateMany.mockResolvedValue({ count: 0 });
    await expect(service.verifyOtp(phone, '123456')).rejects.toMatchObject(tooMany);
    expect(prismaMock.otpCode.update).not.toHaveBeenCalled();
  });

  it('refuses a fourth code within 15 minutes', async () => {
    prismaMock.otpCode.count.mockResolvedValue(3);
    await expect(service.generateOtp('user-1')).rejects.toMatchObject(tooMany);
    expect(prismaMock.otpCode.create).not.toHaveBeenCalled();
    const { where } = prismaMock.otpCode.count.mock.calls[0][0];
    // Successfully used codes do not count, so normal logins are never locked out.
    expect(where).toMatchObject({ userId: 'user-1', usedAt: null });
    expect(Date.now() - where.createdAt.gt.getTime()).toBeGreaterThanOrEqual(15 * 60 * 1000);
  });

  it('retires earlier codes when it issues a new one', async () => {
    await service.generateOtp('user-1');
    expect(prismaMock.otpCode.updateMany).toHaveBeenCalledWith({
      where: { userId: 'user-1', usedAt: null },
      data: { expiresAt: expect.any(Date) },
    });
  });
});
