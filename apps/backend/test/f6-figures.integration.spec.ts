import { RoleName } from '@petlanka/types';
import { AdminApplicationsService } from '../src/modules/applications/admin-applications.service';
import { DocumentStorage } from '../src/modules/applications/document-storage';
import { DashboardService } from '../src/modules/insights/dashboard.service';
import { OwnersService } from '../src/modules/insights/owners.service';
import { ReportsService } from '../src/modules/insights/reports.service';
import { PrismaService } from '../src/prisma/prisma.service';

// Needs a migrated database in DATABASE_URL. Everything runs in one transaction that is rolled back.
// Repeatable read: other writers are invisible, so the differences below are exact.
const ROLLBACK = new Error('rollback');
const superAdmin = { id: 'x', type: 'admin' as const, role: RoleName.SUPER_ADMIN };
// far in the future, so no other row falls in the same months
const now = new Date('2090-03-15T00:00:00Z');

describe('f6 figures (integration)', () => {
  const prisma = new PrismaService();
  beforeAll(() => prisma.$connect());
  afterAll(() => prisma.$disconnect());

  it('match a known set of data, across Colombo month and year boundaries', async () => {
    const run = prisma.$transaction(
      async (client) => {
        const tx = client as unknown as PrismaService;
        const applications = new AdminApplicationsService(tx, {} as DocumentStorage);
        const dashboard = new DashboardService(tx, applications);
        const reports = new ReportsService(tx);
        const owners = new OwnersService(tx);
        const dashBefore = await dashboard.get(superAdmin, now);
        const before = await reports.get(now);

        const tag = `f6it${Date.now()}`;
        const owner = await tx.user.create({
          data: { email: `${tag}@test.lk`, fullName: tag, isVerified: true, district: 'Kandy' },
        });
        let n = 0;
        const add = async (
          submitted: string,
          status: 'PENDING' | 'APPROVED' | 'REJECTED',
          fee: number,
          expiry: string | null,
          decided: string | null = null,
        ): Promise<void> => {
          const licence = expiry && {
            licenceNumber: `${tag}-${n}`,
            licenceType: 'ONE_YEAR' as const,
            licenceIssuedAt: new Date('2000-01-01'),
            licenceExpiresAt: new Date(expiry),
          };
          const pet = await tx.pet.create({
            data: {
              ownerId: owner.id,
              name: tag,
              species: 'Cat',
              breed: 'x',
              sex: 'Male',
              sterilised: true,
              dob: new Date('2020-01-01'),
              city: 'x',
              district: 'Mannar',
              ...licence,
            },
          });
          await tx.application.create({
            data: {
              ownerId: owner.id,
              petId: pet.id,
              submissionId: `${tag}-${n++}`,
              licenceType: 'ONE_YEAR',
              feeAmount: fee,
              paymentMethod: 'CARD',
              mockPayment: true,
              status,
              createdAt: new Date(submitted),
              paidAt: new Date(submitted),
              decidedAt: decided ? new Date(decided) : null,
            },
          });
        };
        // 31 December 2089, 23:59 in Colombo: last year
        await add('2089-12-31T18:29:59.999Z', 'PENDING', 1, null);
        // February, one millisecond before March
        await add(
          '2090-02-28T18:29:59.999Z',
          'APPROVED',
          10,
          '2999-01-01',
          '2090-03-02T18:29:59.999Z',
        );
        // first instant of March
        await add(
          '2090-02-28T18:30:00.000Z',
          'REJECTED',
          100,
          '2000-01-01',
          '2090-03-01T18:30:00Z',
        );
        await add('2090-03-10T00:00:00Z', 'PENDING', 1000, null);

        const dash = await dashboard.get(superAdmin, now);
        expect(dash.registeredPets - dashBefore.registeredPets).toBe(4);
        expect(dash.activeLicences - dashBefore.activeLicences).toBe(1);
        expect(dash.pendingApplications - dashBefore.pendingApplications).toBe(2);
        expect(dashBefore.revenueThisMonth).toEqual({ amount: 0, testData: false });
        expect(dash.revenueThisMonth).toEqual({ amount: 1100, testData: true });
        expect(dash.recentApplications[0]?.submittedAt).toBe('2090-03-10T00:00:00.000Z');

        const report = await reports.get(now);
        expect(report.summary.totalApplications - before.summary.totalApplications).toBe(4);
        expect(report.summary.approved - before.summary.approved).toBe(1);
        expect(report.summary.revenueYearToDate).toEqual({ amount: 1110, testData: true });
        expect(report.monthly.slice(3)).toEqual([
          { month: '2090-01', applications: 0, approved: 0 },
          { month: '2090-02', applications: 1, approved: 1 },
          { month: '2090-03', applications: 2, approved: 0 },
        ]);
        const mannar = (r: typeof report): number =>
          r.byDistrict.find((d) => d.district === 'Mannar')?.count ?? 0;
        expect(mannar(report) - mannar(before)).toBe(4);
        expect(report.summary.averageProcessingDays).not.toBeNull();

        const page = await owners.list({ search: tag });
        expect(page).toMatchObject({ total: 1, data: [{ petCount: 4, district: 'Kandy' }] });
        throw ROLLBACK;
      },
      { isolationLevel: 'RepeatableRead', timeout: 30_000 },
    );
    await expect(run).rejects.toBe(ROLLBACK);
  });
});
