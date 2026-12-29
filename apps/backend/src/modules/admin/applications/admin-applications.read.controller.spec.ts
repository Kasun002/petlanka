import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { INestApplication } from '@nestjs/common';
import { RoleName } from '@petlanka/types';
import request from 'supertest';
import {
  adminApplicationRow,
  createAdminApplicationsApp,
} from '../../../test/admin-applications-app';
import { TokenUser } from '../../../test/pets-app';
import { prismaMock } from '../../../test/prisma-mock';

describe('AdminApplicationsController read', () => {
  let app: INestApplication;
  let uploadDir: string;
  const user: TokenUser = { id: 'admin-1', type: 'admin', role: RoleName.SUPER_ADMIN };

  beforeAll(async () => {
    ({ app, uploadDir } = await createAdminApplicationsApp(user));
    writeFileSync(join(uploadDir, 'abc.pdf'), '%PDF-1.7 <script>alert(1)</script>');
  });
  afterAll(() => app.close());
  beforeEach(() => {
    jest.clearAllMocks();
    Object.assign(user, { type: 'admin', role: RoleName.SUPER_ADMIN });
    prismaMock.$transaction.mockImplementation((all) => Promise.all(all as Promise<unknown>[]));
    prismaMock.application.updateMany.mockResolvedValue({ count: 0 });
    prismaMock.application.findMany.mockResolvedValue([adminApplicationRow]);
    prismaMock.application.count.mockResolvedValue(1);
    prismaMock.application.findFirst.mockResolvedValue(adminApplicationRow);
    prismaMock.application.groupBy.mockResolvedValue([{ status: 'PENDING', _count: { _all: 1 } }]);
  });

  const get = (url: string): request.Test =>
    request(app.getHttpServer()).get(`/v1/admin/applications${url}`);

  it('rejects client tokens', async () => {
    user.type = 'client';
    await get('').expect(403);
    await get('/app-1').expect(403);
    await get('/app-1/documents/doc-1').expect(403);
    expect(prismaMock.application.findMany).not.toHaveBeenCalled();
    expect(prismaMock.applicationDocument.findFirst).not.toHaveBeenCalled();
  });

  it('lists with filters, search and per status counts', async () => {
    const res = await get('?status=PENDING&district=Colombo&search=PL-APP-2026-00012&limit=5');
    expect(res.status).toBe(200);
    expect(res.body.data[0]).toMatchObject({ applicantName: 'Kasun Perera', district: 'Colombo' });
    expect(res.body.counts).toEqual({
      PENDING: 1,
      INFO_REQUIRED: 0,
      APPROVED: 0,
      REJECTED: 0,
      CLOSED: 0,
    });
    const { where, take } = prismaMock.application.findMany.mock.calls[0][0];
    expect(take).toBe(5);
    expect(where).toMatchObject({ status: 'PENDING', pet: { district: 'Colombo' } });
    expect(where.OR).toContainEqual({ seq: 12 });
    expect(prismaMock.application.groupBy.mock.calls[0][0].where.status).toBeUndefined();
  });

  it('closes overdue requests before listing', async () => {
    await get('').expect(200);
    expect(prismaMock.application.updateMany).toHaveBeenCalledWith({
      where: { status: 'INFO_REQUIRED', respondBy: { lt: expect.any(Date) } },
      data: { status: 'CLOSED', respondBy: null, decidedAt: expect.any(Date) },
    });
  });

  it.each(['?limit=51', '?status=NOPE', '?district=Nowhere', '?x=1'])('rejects %s', async (url) => {
    await get(url).expect(400);
  });

  it('shows applicant, pet and notes', async () => {
    const res = await get('/app-1').expect(200);
    expect(res.body).toMatchObject({
      applicant: { nic: '199012345678' },
      pet: { status: 'PENDING', breed: expect.any(String) },
      reviewNotes: 'internal only',
      decidedBy: null,
    });
    prismaMock.application.findFirst.mockResolvedValue(null);
    await get('/nope').expect(404);
  });

  it('serves documents as downloads that are not sniffed', async () => {
    prismaMock.applicationDocument.findFirst.mockResolvedValue({
      storedName: 'abc.pdf',
      mimeType: 'application/pdf',
    });
    const res = await get('/app-1/documents/doc-1').expect(200);
    expect(res.headers['content-disposition']).toBe('attachment; filename="abc.pdf"');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
  });
});
