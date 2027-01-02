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
import { InsightsModule } from '../insights/insights.module';
import { AdminDashboardController } from './dashboard/admin-dashboard.controller';
import { AdminOwnersController } from './owners/admin-owners.controller';
import { AdminReportsController } from './reports/admin-reports.controller';
import { NotificationsModule } from '../notifications/notifications.module';
import { AdminNotificationsController } from './notifications/admin-notifications.controller';
import { SettingsModule } from '../settings/settings.module';
import { AdminSettingsController } from './settings/admin-settings.controller';

import { APP_INTERCEPTOR } from '@nestjs/core';
import { AuditInterceptor } from './audit/audit.interceptor';

@Module({
  // applies to every route; it records only signed-in admins
  providers: [{ provide: APP_INTERCEPTOR, useClass: AuditInterceptor }],
  imports: [
    AdminHealthModule,
    AuthModule,
    PetsModule,
    ApplicationsModule,
    AdminUsersModule,
    InsightsModule,
    NotificationsModule,
    SettingsModule,
  ],
  controllers: [
    AdminAuthController,
    AdminPetsController,
    AdminApplicationsController,
    AdminUsersController,
    AdminAssignmentsController,
    AdminDashboardController,
    AdminOwnersController,
    AdminReportsController,
    AdminNotificationsController,
    AdminSettingsController,
  ],
})
export class AdminModule {}
