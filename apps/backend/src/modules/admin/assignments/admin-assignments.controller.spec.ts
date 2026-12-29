import { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { RoleName } from '@petlanka/types';
import request from 'supertest';
import { AssignmentService } from '../../applications/assignment.service';
import { createAdminApp } from '../../../test/admin-app';
import { adminRow } from '../../../test/admin-rows';
import { TokenUser } from '../../../test/pets-app';
import { prismaMock } from '../../../test/prisma-mock';
import { AdminAssignmentsController } from './admin-assignments.controller';

const item = { applicationId: 'app-1', assigneeId: 'other', previousAssigneeId: null };

describe('AdminAssignmentsController', () => {
  let app: INestApplication;
  const user: TokenUser = { id: 'me', type: 'admin', role: RoleName.ADMIN };

  beforeAll(async () => {
    const providers = [AssignmentService, { provide: ConfigService, useValue: {} }];
    app = await createAdminApp(AdminAssignmentsController, providers, user);
  });
  afterAll(() => app.close());
  beforeEach(() => {
    jest.resetAllMocks();
    Object.assign(user, { type: 'admin', role: RoleName.ADMIN });
    prismaMock.$transaction.mockImplementation((arg) =>
      (arg as (p: typeof prismaMock) => Promise<unknown>)(prismaMock),
    );
    prismaMock.$queryRaw.mockResolvedValue([{ id: 'other' }]);
    prismaMock.application.updateMany.mockResolvedValue({ count: 1 });
    prismaMock.application.findFirst.mockResolvedValue({ id: 'app-1' });
  });

  const http = (): ReturnType<typeof request> => request(app.getHttpServer());
  const assign = (assignments: object[]): request.Test =>
    http().post('/v1/admin/assignments').send({ assignments });

  it.each([
    { type: 'admin', role: RoleName.MODERATOR },
    { type: 'client', role: undefined },
  ] as const)('gives 403 to $type $role', async (who) => {
    Object.assign(user, who);
    await assign([item]).expect(403);
    await http().get('/v1/admin/assignments/reviewers').expect(403);
    expect(prismaMock.application.updateMany).not.toHaveBeenCalled();
  });

  it('assigns only an open application that still has the assignee last read', async () => {
    const res = await assign([item]).expect(200);
    expect(res.body).toEqual({ assigned: 1 });
    // calls[0] closes overdue requests
    expect(prismaMock.application.updateMany.mock.calls[1][0]).toEqual({
      where: { id: 'app-1', assigneeId: null, status: { in: ['PENDING', 'INFO_REQUIRED'] } },
      data: { assigneeId: 'other' },
    });
  });

  it('refuses an unknown or inactive assignee', async () => {
    prismaMock.$queryRaw.mockResolvedValue([]);
    await assign([item]).expect(400);
    expect(prismaMock.application.updateMany).toHaveBeenCalledTimes(1);
  });

  it('gives 409 when the assignment or status changed, 404 for an unknown application', async () => {
    prismaMock.application.updateMany.mockResolvedValue({ count: 0 });
    await assign([item]).expect(409);
    prismaMock.application.findFirst.mockResolvedValue(null);
    await assign([item]).expect(404);
  });

  it.each([
    [[]],
    [[item, item]],
    [[{ applicationId: 'app-1', assigneeId: 'other' }]],
    [[{ ...item, assigneeId: null }]],
    [Array.from({ length: 51 }, (_, i) => ({ ...item, applicationId: `app-${i}` }))],
  ])('rejects the body %#', async (assignments) => {
    await assign(assignments).expect(400);
  });

  it('lists active admins with their open caseload', async () => {
    prismaMock.admin.findMany.mockResolvedValue([adminRow]);
    prismaMock.application.groupBy.mockResolvedValue([
      { assigneeId: 'other', _count: { _all: 3 } },
    ]);
    const res = await http().get('/v1/admin/assignments/reviewers').expect(200);
    expect(res.body).toEqual([
      { id: 'other', name: 'Dilani Abey', role: 'MODERATOR', district: 'Galle', activeCount: 3 },
    ]);
    expect(prismaMock.admin.findMany.mock.calls[0][0].where).toEqual({ isActive: true });
  });
});
