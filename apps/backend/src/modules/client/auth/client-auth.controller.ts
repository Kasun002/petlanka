import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { AuthService } from '../../auth/auth.service';
import { JwtGuard } from '../../auth/guards/jwt.guard';
import { CurrentUser } from '../../auth/decorators/current-user.decorator';
import {
  AuthTokens,
  AuthenticatedUser,
  OtpRequestResponse,
  OtpVerifyResponse,
  EventType as ET,
  type DomainEvent,
  type UserRegisteredPayload,
} from '@petlanka/types';
import { RequestOtpDto } from './dto/request-otp.dto';
import { VerifyOtpDto } from './dto/verify-otp.dto';
import { RegisterClientDto } from './dto/register-client.dto';
import { RefreshTokenDto } from './dto/refresh-token.dto';
import { PrismaService } from '../../../prisma/prisma.service';
import { KafkaProducerService } from '../../shared/kafka/kafka-producer.service';
import { randomUUID } from 'crypto';

@Controller({ path: 'client/auth', version: '1' })
export class ClientAuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly prisma: PrismaService,
    private readonly kafka: KafkaProducerService,
  ) {}

  @Post('otp/request')
  async requestOtp(@Body() dto: RequestOtpDto): Promise<OtpRequestResponse> {
    if (!dto.email && !dto.phone) {
      throw new UnauthorizedException('email or phone required');
    }

    const where = dto.phone ? { phone: dto.phone } : { email: dto.email };
    const user = await this.prisma.user.upsert({
      where,
      create: where,
      update: {},
    });

    const code = await this.auth.generateOtp(user.id);
    // ponytail: OTP delivery via console.log — replace with SMS/email provider
    console.log(`[OTP] ${dto.phone ?? dto.email}: ${code}`);

    return { message: 'OTP sent', expiresInSeconds: 300 };
  }

  @Post('otp/verify')
  async verifyOtp(@Body() dto: VerifyOtpDto): Promise<OtpVerifyResponse> {
    const valid = await this.auth.verifyOtp(dto, dto.code);
    if (!valid) throw new UnauthorizedException('Invalid or expired OTP');

    const where = dto.phone ? { phone: dto.phone } : { email: dto.email };
    const user = await this.prisma.user.findFirst({ where });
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
    const updated = await this.prisma.user.update({
      where: { id: user.id },
      data: {
        fullName: dto.fullName,
        nic: dto.nic,
        province: dto.province,
        district: dto.district,
        city: dto.city,
        streetAddress: dto.streetAddress,
        isVerified: true,
      },
      select: { id: true, fullName: true, phone: true, email: true },
    });

    const event: DomainEvent<UserRegisteredPayload> = {
      eventId: randomUUID(),
      eventType: ET.USER_REGISTERED,
      source: 'api',
      occurredAt: new Date().toISOString(),
      payload: { userId: updated.id, phone: updated.phone ?? undefined, email: updated.email ?? undefined },
    };
    void this.kafka.emit(event);

    return { id: updated.id, fullName: updated.fullName };
  }

  @Post('refresh')
  async refresh(@Body() dto: RefreshTokenDto): Promise<AuthTokens> {
    return this.auth.refreshTokens(dto.refreshToken);
  }

  @Post('logout')
  @UseGuards(JwtGuard)
  @HttpCode(HttpStatus.OK)
  async logout(@Body() dto: RefreshTokenDto): Promise<void> {
    await this.auth.revokeRefreshToken(dto.refreshToken);
  }
}
