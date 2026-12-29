import { Module } from '@nestjs/common';
import { AdminHealthModule } from './health/admin-health.module';
import { AdminAuthController } from './auth/admin-auth.controller';
import { AuthModule } from '../auth/auth.module';
import { PetsModule } from '../pets/pets.module';
import { AdminPetsController } from './pets/admin-pets.controller';
import { ApplicationsModule } from '../applications/applications.module';
import { AdminApplicationsController } from './applications/admin-applications.controller';

@Module({
  imports: [AdminHealthModule, AuthModule, PetsModule, ApplicationsModule],
  controllers: [AdminAuthController, AdminPetsController, AdminApplicationsController],
})
export class AdminModule {}
