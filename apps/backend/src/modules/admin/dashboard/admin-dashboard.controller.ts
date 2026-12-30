import { Controller, Get, UseGuards } from '@nestjs/common';
import { RoleName } from '@petlanka/types';
import type { AdminDashboard, AuthenticatedUser } from '@petlanka/types';
import { CurrentUser } from '../../auth/decorators/current-user.decorator';
import { Roles } from '../../auth/decorators/roles.decorator';
import { JwtGuard } from '../../auth/guards/jwt.guard';
import { RolesGuard } from '../../auth/guards/roles.guard';
import { DashboardService } from '../../insights/dashboard.service';

@Controller({ path: 'admin/dashboard', version: '1' })
@UseGuards(JwtGuard, RolesGuard)
export class AdminDashboardController {
  constructor(private readonly dashboard: DashboardService) {}

  @Get()
  @Roles(...Object.values(RoleName))
  get(@CurrentUser() admin: AuthenticatedUser): Promise<AdminDashboard> {
    return this.dashboard.get(admin);
  }
}
