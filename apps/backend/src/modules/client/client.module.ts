import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ThrottlerModule } from '@nestjs/throttler';
import { ClientHealthModule } from './health/client-health.module';
import { ClientAuthController } from './auth/client-auth.controller';
import { ClientMeController } from './me/client-me.controller';
import { AuthModule } from '../auth/auth.module';
import { UsersModule } from '../users/users.module';
import { PetsModule } from '../pets/pets.module';
import { ClientPetsController } from './pets/client-pets.controller';

@Module({
  imports: [
    ClientHealthModule,
    AuthModule,
    UsersModule,
    PetsModule,
    // ponytail: in-memory and keyed on req.ip. Needs shared storage for several instances,
    // and `trust proxy` behind a reverse proxy.
    ThrottlerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => [
        { ttl: 15 * 60 * 1000, limit: Number(config.get('OTP_IP_LIMIT') ?? 20) },
      ],
    }),
  ],
  controllers: [ClientAuthController, ClientMeController, ClientPetsController],
})
export class ClientModule {}
