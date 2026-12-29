import { Module } from '@nestjs/common';
import { ClientHealthModule } from './health/client-health.module';
import { ClientAuthController } from './auth/client-auth.controller';
import { ClientMeController } from './me/client-me.controller';
import { AuthModule } from '../auth/auth.module';
import { UsersModule } from '../users/users.module';

@Module({
  imports: [ClientHealthModule, AuthModule, UsersModule],
  controllers: [ClientAuthController, ClientMeController],
})
export class ClientModule {}
