import { INestApplication } from '@nestjs/common';
import { RoleName } from '@petlanka/types';
import request from 'supertest';
import {
  adminApplicationRow,
  createAdminApplicationsApp,
} from '../../../test/admin-applications-app';
import { TokenUser } from '../../../test/pets-app';
import { prismaMock } from '../../../test/prisma-mock';

const own = { assigneeId: 'rev-1' };

describe('AdminApplicationsController reviewer scope', () => {
  let app: INestApplication;
  const user: TokenUser = { id: 'rev-1', type: 'admin', role: RoleName.MODERATOR };

  beforeAll(async () => {
    ({ app } = await createAdminApplicationsApp(user));
  });
  afterAll(() => app.close());
  beforeEach(() => {
    jest.resetAllMocks();
    Object.assign(user, { role: RoleName.MODERATOR });
    prismaMock.$transaction.mockImplementation((arg) =>
      Array.isArray(arg) ? Promise.all(arg) : arg(prismaMock),
    );
    prismaMock.application.findMany.mockResolvedValue([]);
    prismaMock.application.groupBy.mockResolvedValue([]);
    prismaMock.application.updateMany.mockResolvedValue({ count: 0 });
    prismaMock.application.findFirst.mockResolvedValue(null);
  });

  const http = (): ReturnType<typeof request> => request(app.getHttpServer());
  const BASE = '/v1/admin/applications';

  it('lists and counts only their own, even when filtering by someone else', async () => {
    await http().get(`${BASE}?assignee=rev-2`).expect(200);
    const { where } = prismaMock.application.findMany.mock.calls[0][0];
    expect(where).toMatchObject({ assigneeId: 'rev-2', AND: [own] });
    expect(prismaMock.application.groupBy.mock.calls[0][0].where).toMatchObject({ AND: [own] });
  });

  it('gets 404 for another application or its document', async () => {
    await http().get(`${BASE}/app-1`).expect(404);
    expect(prismaMock.application.findFirst.mock.calls[0][0].where).toEqual({ id: 'app-1', ...own });
    await http().get(`${BASE}/app-1/documents/doc-1`).expect(404);
    expect(prismaMock.applicationDocument.findFirst.mock.calls[0][0].where).toEqual({
      id: 'doc-1',
      applicationId: 'app-1',
      application: own,
    });
  });

  it('cannot decide or annotate another application', async () => {
    await http().post(`${BASE}/app-1/approve`).expect(404);
    await http().post(`${BASE}/app-1/reject`).send({ reason: 'no' }).expect(404);
    await http()
      .post(`${BASE}/app-1/request-info`)
      .send({ documents: [], questions: ['Q?'], message: 'm', deadlineDays: 7 })
      .expect(404);
    await http().put(`${BASE}/app-1/notes`).send({ notes: 'x' }).expect(404);
    // every second updateMany closes overdue requests
    const writes = prismaMock.application.updateMany.mock.calls
      .map(([args]) => args.where)
      .filter((where) => where.id);
    expect(writes).toHaveLength(4);
    for (const where of writes) expect(where).toMatchObject(own);
    expect(prismaMock.pet.updateMany).not.toHaveBeenCalled();
    expect(prismaMock.infoRequest.create).not.toHaveBeenCalled();
  });

  it('does not limit a manager', async () => {
    user.role = RoleName.ADMIN;
    prismaMock.application.findFirst.mockResolvedValue(adminApplicationRow);
    await http().get(`${BASE}/app-1`).expect(200);
    expect(prismaMock.application.findFirst.mock.calls[0][0].where).toEqual({ id: 'app-1' });
  });

  it('shows the unassigned queue as open applications only', async () => {
    user.role = RoleName.ADMIN;
    await http().get(`${BASE}?assignee=unassigned`).expect(200);
    expect(prismaMock.application.findMany.mock.calls[0][0].where).toMatchObject({
      assigneeId: null,
      status: { in: ['PENDING', 'INFO_REQUIRED'] },
    });
  });
});
