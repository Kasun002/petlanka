import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import { AuthService } from '../../auth/auth.service';
import { JwtGuard } from '../../auth/guards/jwt.guard';
import { AdminLoginResponse, AuthTokens } from '@petlanka/types';
import { AdminLoginDto } from './dto/admin-login.dto';
import { RefreshTokenDto } from './dto/refresh-token.dto';

// per IP and 15 minutes, on top of the per-account limit in AuthService
const ipLimit = (): number => Number(process.env['ADMIN_LOGIN_IP_LIMIT']) || 20;

const REFRESH_LIMIT = { default: { limit: 300, ttl: 15 * 60 * 1000 } };

@Controller({ path: 'admin/auth', version: '1' })
export class AdminAuthController {
  constructor(private readonly auth: AuthService) {}

  @Post('login')
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: ipLimit, ttl: 15 * 60 * 1000 } })
  async login(@Body() dto: AdminLoginDto): Promise<AdminLoginResponse> {
    const admin = await this.auth.validateAdmin(dto.email, dto.password);
    if (!admin) throw new UnauthorizedException('Invalid credentials');

    const tokens = await this.auth.issueTokens(
      admin.id,
      'admin',
      admin.role,
      admin.tokenVersion,
    );
    return {
      ...tokens,
      admin: {
        id: admin.id,
        email: admin.email,
        firstName: admin.firstName,
        lastName: admin.lastName,
        role: admin.role as AdminLoginResponse['admin']['role'],
      },
    };
  }

  @Post('refresh')
  @UseGuards(ThrottlerGuard)
  @Throttle(REFRESH_LIMIT)
  async refresh(@Body() dto: RefreshTokenDto): Promise<AuthTokens> {
    return this.auth.refreshTokens(dto.refreshToken, 'admin');
  }

  @Post('logout')
  @UseGuards(JwtGuard)
  @HttpCode(HttpStatus.OK)
  async logout(@Body() dto: RefreshTokenDto): Promise<void> {
    await this.auth.revokeRefreshToken(dto.refreshToken);
  }
}
