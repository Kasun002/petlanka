import { existsSync, readdirSync } from 'node:fs';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { applicationRow, createApplicationsApp } from '../../../test/applications-app';
import { TokenUser } from '../../../test/pets-app';
import { prismaMock } from '../../../test/prisma-mock';

const PDF = Buffer.from('%PDF-1.7 proof');
const open = {
  ...applicationRow,
  status: 'INFO_REQUIRED',
  infoRequests: [
    {
      id: 'req-1',
      message: 'Please send',
      documents: ['STERILISATION_PROOF'],
      questions: ['Imported or local?'],
      answers: [],
      createdAt: new Date('2026-05-02T00:00:00Z'),
      respondBy: new Date('2030-05-09T00:00:00Z'),
      respondedAt: null,
    },
  ],
};

describe('ClientApplicationsController respond', () => {
  let app: INestApplication;
  let uploadDir: string;
  const user: TokenUser = { id: 'user-1', type: 'client' };

  beforeAll(async () => {
    ({ app, uploadDir } = await createApplicationsApp(user));
  });
  afterAll(() => app.close());
  beforeEach(() => {
    jest.resetAllMocks();
    user.type = 'client';
    prismaMock.$transaction.mockImplementation((arg) =>
      (arg as (p: typeof prismaMock) => Promise<unknown>)(prismaMock),
    );
    prismaMock.application.findFirst.mockResolvedValue(open);
    prismaMock.application.updateMany.mockResolvedValue({ count: 1 });
    prismaMock.infoRequest.updateMany.mockResolvedValue({ count: 1 });
  });

  const respond = (requestId = 'req-1'): request.Test =>
    request(app.getHttpServer())
      .post('/v1/client/applications/app-1/response')
      .field('requestId', requestId);
  const full = (): request.Test =>
    respond().field('answers', ' Local ').attach('STERILISATION_PROOF', PDF, 'a.pdf');
  const files = (): string[] => (existsSync(uploadDir) ? readdirSync(uploadDir) : []);

  it('returns the application to review with the answers and documents', async () => {
    await full().expect(200);
    // the reply is re-read with the client select, which has no internal fields
    expect(prismaMock.application.findFirst.mock.calls[1][0].select).not.toHaveProperty(
      'reviewNotes',
    );
    expect(prismaMock.application.updateMany.mock.calls[1][0]).toMatchObject({
      where: { id: 'app-1', ownerId: 'user-1', status: 'INFO_REQUIRED' },
      data: { status: 'PENDING', respondBy: null },
    });
    expect(prismaMock.infoRequest.updateMany.mock.calls[0][0]).toMatchObject({
      where: { id: 'req-1', applicationId: 'app-1', respondedAt: null },
      data: { answers: ['Local'] },
    });
    expect(prismaMock.applicationDocument.createMany.mock.calls[0][0].data).toMatchObject([
      { applicationId: 'app-1', infoRequestId: 'req-1', kind: 'STERILISATION_PROOF' },
    ]);
  });

  it('accepts a 500 character answer whose line break arrives as CRLF', async () => {
    const answer = `${'a'.repeat(249)}\r\n${'b'.repeat(250)}`;
    await respond()
      .field('answers', answer)
      .attach('STERILISATION_PROOF', PDF, 'a.pdf')
      .expect(200);
    const { data } = prismaMock.infoRequest.updateMany.mock.calls[0][0];
    expect(data.answers).toEqual([answer.replace('\r', '')]);
  });

  it('gives 404 for another client application and 403 to admins', async () => {
    prismaMock.application.findFirst.mockResolvedValue(null);
    await full().expect(404);
    expect(prismaMock.application.findFirst.mock.calls[0][0].where).toEqual({
      id: 'app-1',
      ownerId: 'user-1',
    });
    user.type = 'admin';
    await full().expect(403);
  });

  it('gives 409 when nothing is being asked or the request is an old one', async () => {
    await respond('old').expect(409);
    prismaMock.application.findFirst.mockResolvedValue({ ...open, status: 'CLOSED' });
    await full().expect(409);
    expect(prismaMock.applicationDocument.createMany).not.toHaveBeenCalled();
  });

  it('gives 409 and keeps no file when another response or the deadline won', async () => {
    const before = files().length;
    prismaMock.application.updateMany.mockResolvedValue({ count: 0 });
    await full().expect(409);
    expect(files()).toHaveLength(before);
    expect(prismaMock.applicationDocument.createMany).not.toHaveBeenCalled();
  });

  it('requires every document and answer, and only those', async () => {
    await respond().field('answers', 'Local').expect(400);
    await respond().attach('STERILISATION_PROOF', PDF, 'a.pdf').expect(400);
    await full().attach('ADDRESS_PROOF', PDF, 'b.pdf').expect(400);
    await respond()
      .field('answers', 'Local')
      .attach('STERILISATION_PROOF', Buffer.from('<html>'), 'a.pdf')
      .expect(400);
    expect(prismaMock.application.updateMany.mock.calls.every(([c]) => !c.where.ownerId)).toBe(
      true,
    );
  });
});
