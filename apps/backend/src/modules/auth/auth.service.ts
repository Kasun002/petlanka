import { HttpException, HttpStatus, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { createHash, randomInt, randomUUID } from 'crypto';
import { PrismaService } from '../../prisma/prisma.service';
import { identifierWhere, OtpIdentifier } from './identifier';
import { LoginAttempts } from './login-attempts';
import { hashOtp, otpMatches } from './otp-hash';
import { revokeOnReuse } from './revoke-on-reuse';
import { AuthTokens, JwtPayload, RoleName } from '@petlanka/types';

const OTP_TTL_MS = 5 * 60 * 1000;
const REFRESH_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const BCRYPT_ROUNDS = 10;
const OTP_MAX_ATTEMPTS = 5;
const OTP_MAX_UNUSED_CODES = 3;
const OTP_WINDOW_MS = 15 * 60 * 1000;
const OTP_KEEP_MS = 24 * 60 * 60 * 1000;

const tooManyRequests = (message: string): HttpException =>
  new HttpException(message, HttpStatus.TOO_MANY_REQUESTS);

// compared when there is no usable account, so that case takes as long as a wrong password
const NO_ACCOUNT_HASH = bcrypt.hashSync(randomUUID(), BCRYPT_ROUNDS);

// Not bcrypt: it ignores everything past 72 bytes, so all JWTs of one user would match.
const hashToken = (raw: string): string => createHash('sha256').update(raw).digest('hex');

@Injectable()
export class AuthService {
  private readonly adminLogins = new LoginAttempts();

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
  ) {}

  async generateOtp(userId: string): Promise<string> {
    const now = new Date();
    // ponytail: parallel requests can slip past this count; the per-IP throttle bounds it.
    const recent = await this.prisma.otpCode.count({
      where: { userId, usedAt: null, createdAt: { gt: new Date(now.getTime() - OTP_WINDOW_MS) } },
    });
    if (recent >= OTP_MAX_UNUSED_CODES) throw tooManyRequests('Too many code requests');
    await this.prisma.otpCode.deleteMany({
      where: { userId, createdAt: { lt: new Date(now.getTime() - OTP_KEEP_MS) } },
    });
    // Only the newest code may ever be guessed.
    await this.prisma.otpCode.updateMany({
      where: { userId, usedAt: null },
      data: { expiresAt: now },
    });

    const code = String(randomInt(100000, 1000000));
    await this.prisma.otpCode.create({
      data: {
        userId,
        code: hashOtp(code),
        expiresAt: new Date(Date.now() + OTP_TTL_MS),
      },
    });
    return code;
  }

  async verifyOtp(identifier: OtpIdentifier, code: string): Promise<boolean> {
    const user = identifierWhere(identifier);
    const otp = await this.prisma.otpCode.findFirst({
      where: { user, usedAt: null, expiresAt: { gt: new Date() } },
      orderBy: { createdAt: 'desc' },
    });

    if (!otp) return false;
    // Claim an attempt before comparing, so parallel guesses cannot exceed the cap.
    const { count } = await this.prisma.otpCode.updateMany({
      where: { id: otp.id, usedAt: null, attempts: { lt: OTP_MAX_ATTEMPTS } },
      data: { attempts: { increment: 1 } },
    });
    if (count !== 1) throw tooManyRequests('Too many attempts, request a new code');
    if (!otpMatches(code, otp.code)) return false;

    await this.prisma.otpCode.update({
      where: { id: otp.id },
      data: { usedAt: new Date() },
    });
    return true;
  }

  async issueTokens(
    sub: string,
    type: 'client' | 'admin',
    role?: string,
    // admin tokens only: Admin.tokenVersion at sign-in
    ver?: number,
  ): Promise<AuthTokens> {
    const claims = { sub, type, role: role as RoleName | undefined, ver };
    const access: JwtPayload = { ...claims, use: 'access' };
    const refresh: JwtPayload = { ...claims, use: 'refresh' };

    const accessToken = this.jwt.sign(access, { expiresIn: '15m' });
    const refreshToken = this.jwt.sign(refresh, { expiresIn: '7d', jwtid: randomUUID() });

    await this.prisma.refreshToken.deleteMany({
      where: { ...(type === 'client' ? { userId: sub } : { adminId: sub }), expiresAt: { lt: new Date() } },
    });
    await this.prisma.refreshToken.create({
      data: {
        token: hashToken(refreshToken),
        ...(type === 'client' ? { userId: sub } : { adminId: sub }),
        expiresAt: new Date(Date.now() + REFRESH_TTL_MS),
      },
    });

    if (type === 'admin') {
      await this.prisma.admin.update({ where: { id: sub }, data: { lastActiveAt: new Date() } });
    }

    return { accessToken, refreshToken, expiresIn: 15 * 60 };
  }

  async refreshTokens(rawToken: string, expected: 'client' | 'admin'): Promise<AuthTokens> {
    const claims = this.refreshClaims(rawToken);
    if (!claims) throw new UnauthorizedException();
    const record = await this.prisma.refreshToken.findUnique({
      where: { token: hashToken(rawToken), revokedAt: null, expiresAt: { gt: new Date() } },
    });
    if (!record) await revokeOnReuse(this.prisma, hashToken(rawToken));
    const sub = expected === 'admin' ? record?.adminId : record?.userId;
    if (!record || !sub) throw new UnauthorizedException();
    if (expected === 'client') await this.requireActiveUser(sub);
    // Read again rather than copy from the old token: the role may have changed.
    const admin = expected === 'admin' ? await this.activeAdmin(sub, claims.ver) : undefined;

    // Conditional revoke: of two parallel calls with one token, only one gets count 1.
    const { count } = await this.prisma.refreshToken.updateMany({
      where: { id: record.id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    if (count !== 1) throw new UnauthorizedException();

    return this.issueTokens(sub, expected, admin?.role, admin?.tokenVersion);
  }

  private async requireActiveUser(id: string): Promise<void> {
    const user = await this.prisma.user.findUnique({ where: { id }, select: { isActive: true } });
    if (!user?.isActive) throw new UnauthorizedException();
  }

  private async activeAdmin(
    id: string,
    ver = 0,
  ): Promise<{ role: string; tokenVersion: number }> {
    const admin = await this.prisma.admin.findUnique({
      where: { id },
      select: { role: true, isActive: true, tokenVersion: true },
    });
    if (!admin?.isActive || admin.tokenVersion !== ver) throw new UnauthorizedException();
    return admin;
  }

  private refreshClaims(rawToken: string): JwtPayload | null {
    try {
      const claims = this.jwt.verify<JwtPayload>(rawToken);
      return claims.use === 'refresh' ? claims : null;
    } catch {
      return null;
    }
  }

  async revokeRefreshToken(rawToken: string): Promise<void> {
    await this.prisma.refreshToken.updateMany({
      where: { token: hashToken(rawToken), revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async validateAdmin(
    email: string,
    password: string,
  ): Promise<{
    id: string;
    email: string;
    firstName: string;
    lastName: string;
    role: string;
    tokenVersion: number;
  } | null> {
    this.adminLogins.claim(email);
    // accounts created in the app are stored lower case
    const lower = email.toLowerCase();
    let admin = await this.prisma.admin.findUnique({ where: { email } });
    if (!admin && lower !== email) {
      admin = await this.prisma.admin.findUnique({ where: { email: lower } });
    }
    const usable = admin?.isActive ? admin : null;
    const matches = await bcrypt.compare(password, usable?.passwordHash ?? NO_ACCOUNT_HASH);
    if (!usable || !matches) return null;
    this.adminLogins.clear(email);
    return usable;
  }

}
