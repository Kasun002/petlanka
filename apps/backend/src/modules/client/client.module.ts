import { Module } from '@nestjs/common';
import { ClientHealthModule } from './health/client-health.module';
import { ClientAuthController } from './auth/client-auth.controller';
import { AuthModule } from '../auth/auth.module';
import { UsersModule } from './users/users.module';
import { PetsModule } from './pets/pets.module';
import { ApplicationsModule } from './applications/applications.module';
import { NotificationsModule } from './notifications/notifications.module';

@Module({
  imports: [ClientHealthModule, AuthModule, UsersModule, PetsModule, ApplicationsModule, NotificationsModule],
  controllers: [ClientAuthController],
})
export class ClientModule {}
