import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  UnauthorizedException,
  UseGuards, Logger } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import { identifierWhere } from '../../auth/identifier';
import { AuthService } from '../../auth/auth.service';
import { JwtGuard } from '../../auth/guards/jwt.guard';
import { CurrentUser } from '../../auth/decorators/current-user.decorator';
import {
  AuthTokens,
  AuthenticatedUser,
  OtpRequestResponse,
  OtpVerifyResponse,
} from '@petlanka/types';
import { RequestOtpDto } from './dto/request-otp.dto';
import { VerifyOtpDto } from './dto/verify-otp.dto';
import { RegisterClientDto } from './dto/register-client.dto';
import { RefreshTokenDto } from './dto/refresh-token.dto';
import { UsersService } from '../../users/users.service';
import { PrismaService } from '../../../prisma/prisma.service';

@Controller({ path: 'client/auth', version: '1' })
export class ClientAuthController {
  private readonly logger = new Logger(ClientAuthController.name);

  constructor(
    private readonly auth: AuthService,
    private readonly prisma: PrismaService,
    private readonly users: UsersService,
  ) {}

  @Post('otp/request')
  @UseGuards(ThrottlerGuard)
  async requestOtp(@Body() dto: RequestOtpDto): Promise<OtpRequestResponse> {
    const where = identifierWhere(dto);
    const user = await this.prisma.user.upsert({
      where,
      create: where,
      update: {},
    });

    const code = await this.auth.generateOtp(user.id);
    // ponytail: OTP delivery via console.log — replace with SMS/email provider
    this.logger.log(`[OTP] ${dto.phone ?? dto.email}: ${code}`);

    return { message: 'OTP sent', expiresInSeconds: 300 };
  }

  @Post('otp/verify')
  @UseGuards(ThrottlerGuard)
  async verifyOtp(@Body() dto: VerifyOtpDto): Promise<OtpVerifyResponse> {
    const where = identifierWhere(dto);
    const valid = await this.auth.verifyOtp(dto, dto.code);
    if (!valid) throw new UnauthorizedException('Invalid or expired OTP');

    const user = await this.prisma.user.findUnique({ where });
    if (!user) throw new UnauthorizedException();

    const tokens = await this.auth.issueTokens(user.id, 'client');
    return { ...tokens, isNewUser: !user.fullName };
  }

  @Post('register')
  @UseGuards(JwtGuard)
  async register(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: RegisterClientDto,
  ): Promise<{ id: string; fullName: string | null }> {
    const { id, fullName } = await this.users.updateProfile(user.id, { ...dto, isVerified: true });
    return { id, fullName };
  }

  @Post('refresh')
  async refresh(@Body() dto: RefreshTokenDto): Promise<AuthTokens> {
    return this.auth.refreshTokens(dto.refreshToken, 'client');
  }

  @Post('logout')
  @UseGuards(JwtGuard)
  @HttpCode(HttpStatus.OK)
  async logout(@Body() dto: RefreshTokenDto): Promise<void> {
    await this.auth.revokeRefreshToken(dto.refreshToken);
  }
}
