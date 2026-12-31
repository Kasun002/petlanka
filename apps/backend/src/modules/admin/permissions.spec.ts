import { RequestMethod } from '@nestjs/common';
import { GUARDS_METADATA, METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { Reflector } from '@nestjs/core';
import { RoleName } from '@petlanka/types';
import { JwtGuard } from '../auth/guards/jwt.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { AdminApplicationsController } from './applications/admin-applications.controller';
import { AdminAssignmentsController } from './assignments/admin-assignments.controller';
import { AdminDashboardController } from './dashboard/admin-dashboard.controller';
import { AdminOwnersController } from './owners/admin-owners.controller';
import { AdminReportsController } from './reports/admin-reports.controller';
import { AdminNotificationsController } from './notifications/admin-notifications.controller';
import { AdminPetsController } from './pets/admin-pets.controller';
import { AdminUsersController } from './users/admin-users.controller';

const { SUPER_ADMIN, ADMIN, MODERATOR } = RoleName;
const ALL = [SUPER_ADMIN, ADMIN, MODERATOR];

// the permission tables of plan/handoff/f5-assign-users.md and f6-dashboard-owners-reports.md
const TABLE = [
  { controller: AdminUsersController, roles: [SUPER_ADMIN], routes: 5 },
  { controller: AdminAssignmentsController, roles: [SUPER_ADMIN, ADMIN], routes: 2 },
  { controller: AdminApplicationsController, roles: ALL, routes: 7 },
  { controller: AdminPetsController, roles: ALL, routes: 2 },
  { controller: AdminDashboardController, roles: ALL, routes: 1 },
  { controller: AdminOwnersController, roles: [SUPER_ADMIN, ADMIN], routes: 1 },
  { controller: AdminReportsController, roles: [SUPER_ADMIN, ADMIN], routes: 1 },
  { controller: AdminNotificationsController, roles: ALL, routes: 3 },
];

describe('admin permission table', () => {
  it.each(TABLE)('$controller.name is guarded and allows $roles', ({ controller, roles, routes }) => {
    expect(Reflect.getMetadata(GUARDS_METADATA, controller)).toEqual([JwtGuard, RolesGuard]);
    expect(Reflect.getMetadata(PATH_METADATA, controller)).toMatch(/^admin\//);
    const prototype = controller.prototype as unknown as Record<string, () => unknown>;
    const handlers = Object.getOwnPropertyNames(prototype)
      .map((name) => prototype[name]!)
      .filter((fn) => Reflect.getMetadata(METHOD_METADATA, fn) in RequestMethod);
    expect(handlers).toHaveLength(routes);
    for (const handler of handlers) {
      const allowed = new Reflector().getAllAndOverride<RoleName[]>('roles', [handler, controller]);
      expect([...allowed].sort()).toEqual([...roles].sort());
    }
  });
});
