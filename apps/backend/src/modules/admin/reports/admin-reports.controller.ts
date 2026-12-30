import { Controller, Get, UseGuards } from '@nestjs/common';
import { REPORT_ROLES } from '@petlanka/types';
import type { AdminReport } from '@petlanka/types';
import { Roles } from '../../auth/decorators/roles.decorator';
import { JwtGuard } from '../../auth/guards/jwt.guard';
import { RolesGuard } from '../../auth/guards/roles.guard';
import { ReportsService } from '../../insights/reports.service';

@Controller({ path: 'admin/reports', version: '1' })
@UseGuards(JwtGuard, RolesGuard)
export class AdminReportsController {
  constructor(private readonly reports: ReportsService) {}

  @Get()
  @Roles(...REPORT_ROLES)
  get(): Promise<AdminReport> {
    return this.reports.get();
  }
}
