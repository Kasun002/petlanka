import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { applicationRow, createApplicationsApp } from '../../../test/applications-app';
import { TokenUser } from '../../../test/pets-app';
import { prismaMock } from '../../../test/prisma-mock';

describe('ClientApplicationsController read', () => {
  let app: INestApplication;
  let uploadDir: string;
  const user: TokenUser = { id: 'user-1', type: 'client' };

  beforeAll(async () => {
    ({ app, uploadDir } = await createApplicationsApp(user));
    writeFileSync(join(uploadDir, 'abc.pdf'), '%PDF-1.7');
  });
  afterAll(() => app.close());
  beforeEach(() => {
    jest.resetAllMocks();
    user.type = 'client';
    prismaMock.$transaction.mockImplementation((all) => Promise.all(all as Promise<unknown>[]));
    prismaMock.application.findMany.mockResolvedValue([applicationRow]);
    prismaMock.application.count.mockResolvedValue(1);
    prismaMock.application.findFirst.mockResolvedValue(applicationRow);
  });

  const get = (url: string): request.Test =>
    request(app.getHttpServer()).get(`/v1/client/applications${url}`);

  it('lists only the token owner applications, optionally for one pet', async () => {
    const res = await get('?petId=pet-9&page=2&limit=5').expect(200);
    expect(res.body).toMatchObject({ total: 1, page: 2, limit: 5 });
    const where = { ownerId: 'user-1', petId: 'pet-9' };
    expect(prismaMock.application.findMany.mock.calls[0][0]).toMatchObject({
      where,
      skip: 5,
      take: 5,
    });
    expect(prismaMock.application.count).toHaveBeenCalledWith({ where });
  });

  it('reads one by id and owner together, without internal fields', async () => {
    const res = await get('/app-1').expect(200);
    expect(res.body).toEqual({
      id: 'app-1',
      number: 'PL-APP-2026-00012',
      status: 'PENDING',
      pet: applicationRow.pet,
      licenceType: 'THREE_YEAR',
      fee: 4050,
      paymentMethod: 'CARD',
      mockPayment: true,
      paidAt: '2026-05-01T04:00:00.000Z',
      submittedAt: '2026-05-01T04:00:00.000Z',
      updatedAt: '2026-05-01T04:00:00.000Z',
      documents: applicationRow.documents,
      decidedAt: null,
      rejectionReason: null,
      infoRequests: [],
    });
    const { where, select } = prismaMock.application.findFirst.mock.calls[0][0];
    expect(where).toEqual({ id: 'app-1', ownerId: 'user-1' });
    expect(select.documents.select).not.toHaveProperty('storedName');
    expect(select).not.toHaveProperty('reviewNotes');
    expect(select).not.toHaveProperty('decidedBy');
  });

  it('serves a document to its owner as a private attachment', async () => {
    const { findFirst } = prismaMock.applicationDocument;
    findFirst.mockResolvedValue({ storedName: 'abc.pdf', mimeType: 'application/pdf' });
    const res = await get('/app-1/documents/doc-1').expect(200);
    expect(res.headers['content-type']).toBe('application/pdf');
    expect(res.headers['content-disposition']).toBe('attachment; filename="abc.pdf"');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['cache-control']).toBe('private, no-store');
    expect(findFirst.mock.calls[0][0].where).toEqual({
      id: 'doc-1',
      applicationId: 'app-1',
      application: { ownerId: 'user-1' },
    });
  });

  it("returns 404 for someone else's or a missing application or document", async () => {
    prismaMock.application.findFirst.mockResolvedValue(null);
    prismaMock.applicationDocument.findFirst.mockResolvedValue(null);
    await get('/app-2').expect(404);
    await get('/app-2/documents/doc-1').expect(404);
  });

  it.each(['?limit=51', '?ownerId=user-2', `/${'a'.repeat(65)}`])(
    'returns 400 for %s',
    async (url) => {
      await get(url).expect(400);
    },
  );

  it('rejects an admin token', async () => {
    user.type = 'admin';
    await get('').expect(403);
    await get('/app-1').expect(403);
    await get('/app-1/documents/doc-1').expect(403);
    expect(prismaMock.application.findFirst).not.toHaveBeenCalled();
  });
});
