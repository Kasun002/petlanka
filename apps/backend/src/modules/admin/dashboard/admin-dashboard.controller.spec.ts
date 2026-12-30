import { INestApplication } from '@nestjs/common';
import { RoleName } from '@petlanka/types';
import request from 'supertest';
import { createAdminApp } from '../../../test/admin-app';
import { TokenUser } from '../../../test/pets-app';
import { prismaMock } from '../../../test/prisma-mock';
import { AdminApplicationsService } from '../../applications/admin-applications.service';
import { DocumentStorage } from '../../applications/document-storage';
import { DashboardService } from '../../insights/dashboard.service';
import { AdminDashboardController } from './admin-dashboard.controller';

const row = {
  id: 'app-1',
  seq: 7,
  status: 'PENDING',
  licenceType: 'ONE_YEAR',
  createdAt: new Date('2027-03-01T00:00:00Z'),
  assignee: null,
  owner: { fullName: 'Kasun Perera' },
  pet: { id: 'pet-1', name: 'Milo', species: 'Dog', district: 'Colombo' },
};

describe('AdminDashboardController', () => {
  let app: INestApplication;
  const user: TokenUser = { id: 'rev-1', type: 'admin', role: RoleName.ADMIN };

  beforeAll(async () => {
    app = await createAdminApp(
      AdminDashboardController,
      [DashboardService, AdminApplicationsService, { provide: DocumentStorage, useValue: {} }],
      user,
    );
  });
  afterAll(() => app.close());
  beforeEach(() => {
    jest.clearAllMocks();
    Object.assign(user, { type: 'admin', role: RoleName.ADMIN });
    prismaMock.pet.count.mockResolvedValueOnce(12).mockResolvedValueOnce(9);
    prismaMock.application.updateMany.mockResolvedValue({ count: 0 });
    prismaMock.application.findMany.mockResolvedValue([row]);
    prismaMock.application.count.mockResolvedValue(1);
    prismaMock.application.groupBy.mockResolvedValue([{ status: 'PENDING', _count: { _all: 4 } }]);
    prismaMock.application.aggregate.mockResolvedValue({ _sum: { feeAmount: 5500 } });
  });

  const get = (): request.Test => request(app.getHttpServer()).get('/v1/admin/dashboard');

  it('returns the figures and the newest five', async () => {
    const res = await get().expect(200);
    expect(res.body).toMatchObject({
      registeredPets: 12,
      activeLicences: 9,
      pendingApplications: 4,
      revenueThisMonth: { amount: 5500, testData: true },
      recentApplications: [{ id: 'app-1', applicantName: 'Kasun Perera', district: 'Colombo' }],
    });
    expect(prismaMock.application.findMany.mock.calls[0][0]).toMatchObject({ take: 5 });
  });

  it('is zero, not null, with no data', async () => {
    jest.resetAllMocks();
    prismaMock.pet.count.mockResolvedValue(0);
    prismaMock.application.findMany.mockResolvedValue([]);
    prismaMock.application.count.mockResolvedValue(0);
    prismaMock.application.groupBy.mockResolvedValue([]);
    prismaMock.application.aggregate.mockResolvedValue({ _sum: { feeAmount: null } });
    const res = await get().expect(200);
    expect(res.body).toEqual({
      registeredPets: 0,
      activeLicences: 0,
      pendingApplications: 0,
      revenueThisMonth: { amount: 0, testData: false },
      recentApplications: [],
    });
  });

  it('limits a reviewer to their own applications and hides revenue', async () => {
    user.role = RoleName.MODERATOR;
    const res = await get().expect(200);
    expect(res.body.revenueThisMonth).toBeNull();
    const own = { AND: [{ assigneeId: 'rev-1' }] };
    expect(prismaMock.application.findMany.mock.calls[0][0].where).toMatchObject(own);
    expect(prismaMock.application.groupBy.mock.calls[0][0].where).toMatchObject(own);
    expect(prismaMock.application.aggregate).not.toHaveBeenCalled();
  });

  it('rejects client tokens', async () => {
    user.type = 'client';
    await get().expect(403);
    expect(prismaMock.pet.count).not.toHaveBeenCalled();
  });
});
