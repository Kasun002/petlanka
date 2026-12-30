import { INestApplication } from '@nestjs/common';
import { RoleName } from '@petlanka/types';
import request from 'supertest';
import { createAdminApp } from '../../../test/admin-app';
import { TokenUser } from '../../../test/pets-app';
import { prismaMock } from '../../../test/prisma-mock';
import { ReportsService } from '../../insights/reports.service';
import { AdminReportsController } from './admin-reports.controller';

type Range = { gte: Date; lt: Date };

describe('AdminReportsController', () => {
  let app: INestApplication;
  const user: TokenUser = { id: 'admin-1', type: 'admin', role: RoleName.ADMIN };

  beforeAll(async () => {
    jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate', 'setTimeout', 'setInterval'] });
    // 00:00 on 1 January in Colombo, still 31 December in UTC
    jest.setSystemTime(new Date('2026-12-31T18:30:00Z'));
    app = await createAdminApp(AdminReportsController, [ReportsService], user);
  });
  afterAll(async () => {
    jest.useRealTimers();
    await app.close();
  });
  beforeEach(() => {
    jest.resetAllMocks();
    Object.assign(user, { type: 'admin', role: RoleName.ADMIN });
    prismaMock.application.count.mockResolvedValue(0);
    prismaMock.application.aggregate.mockResolvedValue({ _sum: { feeAmount: null } });
    prismaMock.$queryRaw.mockResolvedValue([]);
  });

  const get = (): request.Test => request(app.getHttpServer()).get('/v1/admin/reports');

  it('has six empty months ending with the Colombo month', async () => {
    const res = await get().expect(200);
    expect(res.body.summary).toEqual({
      totalApplications: 0,
      approved: 0,
      averageProcessingDays: null,
      revenueYearToDate: { amount: 0, testData: false },
    });
    expect(res.body.monthly.map((m: { month: string }) => m.month)).toEqual([
      '2026-08',
      '2026-09',
      '2026-10',
      '2026-11',
      '2026-12',
      '2027-01',
    ]);
    expect(res.body.byDistrict).toEqual([]);
  });

  it('sums revenue from 1 January in Colombo', async () => {
    await get().expect(200);
    const paidAt: Range = prismaMock.application.aggregate.mock.calls[0][0].where.paidAt;
    expect(paidAt.gte.toISOString()).toBe('2026-12-31T18:30:00.000Z');
    expect(paidAt.lt.toISOString()).toBe('2027-12-31T18:30:00.000Z');
  });

  it('rounds the processing time to one decimal in days', async () => {
    prismaMock.$queryRaw
      .mockResolvedValueOnce([{ seconds: 2.44 * 86_400 }])
      .mockResolvedValueOnce([{ district: 'Kandy', count: 3 }]);
    const res = await get().expect(200);
    expect(res.body.summary.averageProcessingDays).toBe(2.4);
    expect(res.body.byDistrict).toEqual([{ district: 'Kandy', count: 3 }]);
  });

  it.each([
    ['a reviewer', { role: RoleName.MODERATOR }],
    ['a client', { type: 'client' as const }],
  ])('is 403 for %s', async (_, change) => {
    Object.assign(user, change);
    await get().expect(403);
    expect(prismaMock.application.count).not.toHaveBeenCalled();
  });
});
