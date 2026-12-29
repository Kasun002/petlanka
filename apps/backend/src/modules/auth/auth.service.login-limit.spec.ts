import { HttpException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as bcrypt from 'bcryptjs';
import { jwtMockProvider } from '../../test/jwt-mock';
import { prismaMock, prismaMockProvider } from '../../test/prisma-mock';
import { AuthService } from './auth.service';

jest.mock('bcryptjs', () => {
  const actual = jest.requireActual<typeof bcrypt>('bcryptjs');
  // the module's own exports cannot be spied on
  return { ...actual, compare: jest.fn(actual.compare) };
});

const EMAIL = 'admin@petlanka.lk';
const passwordHash = bcrypt.hashSync('correct-pass', 10);
const admin = { id: 'admin-1', email: EMAIL, passwordHash, isActive: true };

describe('AuthService admin sign-in limit', () => {
  let service: AuthService;

  beforeEach(async () => {
    jest.restoreAllMocks();
    jest.clearAllMocks();
    const module = await Test.createTestingModule({
      providers: [AuthService, prismaMockProvider, jwtMockProvider],
    }).compile();
    service = module.get(AuthService);
    prismaMock.admin.findUnique.mockResolvedValue(admin);
  });

  const status = (call: Promise<unknown>): Promise<unknown> =>
    call.then(
      (value) => (value ? 200 : 401),
      (error: HttpException) => error.getStatus(),
    );
  const attempt = (password: string, email = EMAIL): Promise<unknown> =>
    status(service.validateAdmin(email, password));
  const fail = async (times: number, email = EMAIL): Promise<void> => {
    for (let i = 0; i < times; i++) expect(await attempt('wrong-pass', email)).toBe(401);
  };

  it('locks after 5 failures, even for the right password', async () => {
    await fail(5);
    expect(await attempt('correct-pass')).toBe(429);
    expect(await attempt('correct-pass', 'ADMIN@petlanka.lk')).toBe(429);
  });

  it('treats an unknown email exactly the same', async () => {
    prismaMock.admin.findUnique.mockResolvedValue(null);
    await fail(5, 'nobody@petlanka.lk');
    expect(await attempt('wrong-pass', 'nobody@petlanka.lk')).toBe(429);
  });

  it.each([null, { ...admin, isActive: false }, admin])(
    'compares a password hash whether or not the account can sign in (%#)',
    async (row) => {
      prismaMock.admin.findUnique.mockResolvedValue(row);
      const compare = jest.mocked(bcrypt.compare);
      compare.mockClear();
      await attempt('wrong-pass');
      expect(compare).toHaveBeenCalledTimes(1);
    },
  );

  it('lets no parallel guess slip past', async () => {
    const out = await Promise.all(Array.from({ length: 20 }, () => attempt('wrong-pass')));
    expect(out.filter((s) => s === 401)).toHaveLength(5);
    expect(out.filter((s) => s === 429)).toHaveLength(15);
  });

  it('starts over after a successful sign-in', async () => {
    await fail(4);
    expect(await attempt('correct-pass')).toBe(200);
    await fail(5);
  });

  it('unlocks 5 minutes after the first failure, however often it was tried meanwhile', async () => {
    const start = Date.now();
    const now = jest.spyOn(Date, 'now').mockReturnValue(start);
    await fail(5);
    now.mockReturnValue(start + 4 * 60_000);
    expect(await attempt('wrong-pass')).toBe(429);
    now.mockReturnValue(start + 5 * 60_000 + 1);
    expect(await attempt('correct-pass')).toBe(200);
  });

  it('counts each account on its own', async () => {
    await fail(5, 'other@petlanka.lk');
    expect(await attempt('correct-pass')).toBe(200);
  });
});
