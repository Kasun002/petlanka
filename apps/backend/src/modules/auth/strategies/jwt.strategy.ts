import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { AuthenticatedUser, JwtPayload, RoleName } from '@petlanka/types';
import { PrismaService } from '../../../prisma/prisma.service';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    config: ConfigService,
    private readonly prisma: PrismaService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      secretOrKey: config.getOrThrow<string>('JWT_SECRET'),
    });
  }

  async validate(payload: JwtPayload): Promise<AuthenticatedUser> {
    const { sub, type, role, use, ver } = payload;
    if (use !== 'access' || !sub) throw new UnauthorizedException();
    if (type !== 'admin') {
      const user = await this.prisma.user.findUnique({ where: { id: sub }, select: { isActive: true } });
      if (!user?.isActive) throw new UnauthorizedException();
      return { id: sub, type, role };
    }
    // checked on every request, so deactivation and role changes apply at once
    const admin = await this.prisma.admin.findUnique({
      where: { id: sub },
      select: { role: true, isActive: true, tokenVersion: true },
    });
    if (!admin?.isActive || admin.tokenVersion !== (ver ?? 0)) throw new UnauthorizedException();
    return { id: sub, type, role: admin.role as RoleName };
  }
}
