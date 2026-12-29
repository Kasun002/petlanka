import { Module } from '@nestjs/common';
import { AdminHealthModule } from './health/admin-health.module';
import { AdminAuthController } from './auth/admin-auth.controller';
import { AuthModule } from '../auth/auth.module';
import { PetsModule } from '../pets/pets.module';
import { AdminPetsController } from './pets/admin-pets.controller';
import { ApplicationsModule } from '../applications/applications.module';
import { AdminApplicationsController } from './applications/admin-applications.controller';
import { AdminUsersModule } from '../admin-users/admin-users.module';
import { AdminUsersController } from './users/admin-users.controller';
import { AdminAssignmentsController } from './assignments/admin-assignments.controller';

@Module({
  imports: [AdminHealthModule, AuthModule, PetsModule, ApplicationsModule, AdminUsersModule],
  controllers: [
    AdminAuthController,
    AdminPetsController,
    AdminApplicationsController,
    AdminUsersController,
    AdminAssignmentsController,
  ],
})
export class AdminModule {}
