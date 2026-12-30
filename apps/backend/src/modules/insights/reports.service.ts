import { Injectable } from '@nestjs/common';
import type { AdminReport } from '@petlanka/types';
import { PrismaService } from '../../prisma/prisma.service';
import { monthKey, monthStart, yearStart } from './colombo-period';
import { revenueBetween } from './revenue';

const MONTHS = 6;
const DAY_SECONDS = 86_400;

@Injectable()
export class ReportsService {
  constructor(private readonly prisma: PrismaService) {}

  async get(now = new Date()): Promise<AdminReport> {
    const [totalApplications, approved, averageProcessingDays, revenueYearToDate] =
      await Promise.all([
        this.prisma.application.count(),
        this.prisma.application.count({ where: { status: 'APPROVED' } }),
        this.averageProcessingDays(),
        revenueBetween(this.prisma, yearStart(now), yearStart(now, 1)),
      ]);
    const [monthly, byDistrict] = await Promise.all([this.monthly(now), this.byDistrict()]);
    return {
      summary: { totalApplications, approved, averageProcessingDays, revenueYearToDate },
      monthly,
      byDistrict,
    };
  }

  private async averageProcessingDays(): Promise<number | null> {
    const [row] = await this.prisma.$queryRaw<{ seconds: number | null }[]>`
      SELECT AVG(EXTRACT(EPOCH FROM ("decidedAt" - "createdAt")))::float8 AS seconds
      FROM "Application" WHERE "status" IN ('APPROVED', 'REJECTED')`;
    const seconds = row?.seconds ?? null;
    return seconds === null ? null : Math.round((seconds / DAY_SECONDS) * 10) / 10;
  }

  /** A fixed number of counts, not one per row. */
  private monthly(now: Date): Promise<AdminReport['monthly']> {
    const months = Array.from({ length: MONTHS }, async (_, i) => {
      const from = monthStart(now, i + 1 - MONTHS);
      const createdAt = { gte: from, lt: monthStart(now, i + 2 - MONTHS) };
      const [applications, approved] = await Promise.all([
        this.prisma.application.count({ where: { createdAt } }),
        this.prisma.application.count({ where: { createdAt, status: 'APPROVED' } }),
      ]);
      return { month: monthKey(from), applications, approved };
    });
    return Promise.all(months);
  }

  private byDistrict(): Promise<AdminReport['byDistrict']> {
    return this.prisma.$queryRaw<AdminReport['byDistrict']>`
      SELECT p."district", COUNT(*)::int AS "count"
      FROM "Application" a JOIN "Pet" p ON p."id" = a."petId"
      GROUP BY p."district" ORDER BY "count" DESC, p."district"`;
  }
}
