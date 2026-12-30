import { Injectable } from '@nestjs/common';
import { REPORT_ROLES } from '@petlanka/types';
import type { AdminDashboard, AuthenticatedUser } from '@petlanka/types';
import { PrismaService } from '../../prisma/prisma.service';
import { AdminApplicationsService } from '../applications/admin-applications.service';
import { today } from '../pets/pet-status';
import { monthStart } from './colombo-period';
import { revenueBetween } from './revenue';

const RECENT = 5;

@Injectable()
export class DashboardService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly applications: AdminApplicationsService,
  ) {}

  async get(admin: AuthenticatedUser, now = new Date()): Promise<AdminDashboard> {
    // revenue is a total over all applications, so only for those who may see the reports
    const seesTotals = !!admin.role && REPORT_ROLES.includes(admin.role);
    const [registeredPets, activeLicences, list, revenueThisMonth] = await Promise.all([
      this.prisma.pet.count(),
      this.prisma.pet.count({ where: { licenceExpiresAt: { gte: today(now) } } }),
      // the applications list already applies the reviewer scope
      this.applications.list({ limit: RECENT }, admin),
      seesTotals ? revenueBetween(this.prisma, monthStart(now), monthStart(now, 1)) : null,
    ]);
    return {
      registeredPets,
      activeLicences,
      pendingApplications: list.counts.PENDING,
      revenueThisMonth,
      recentApplications: list.data,
    };
  }
}
