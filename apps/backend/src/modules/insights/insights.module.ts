import { Module } from '@nestjs/common';
import { ApplicationsModule } from '../applications/applications.module';
import { DashboardService } from './dashboard.service';
import { OwnersService } from './owners.service';
import { ReportsService } from './reports.service';

/** Read-only admin figures and the owner list. */
@Module({
  imports: [ApplicationsModule],
  providers: [DashboardService, OwnersService, ReportsService],
  exports: [DashboardService, OwnersService, ReportsService],
})
export class InsightsModule {}
