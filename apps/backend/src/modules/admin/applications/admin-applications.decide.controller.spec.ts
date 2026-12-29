import { INestApplication } from '@nestjs/common';
import { RoleName } from '@petlanka/types';
import request from 'supertest';
import {
  adminApplicationRow,
  createAdminApplicationsApp,
} from '../../../test/admin-applications-app';
import { TokenUser } from '../../../test/pets-app';
import { prismaMock } from '../../../test/prisma-mock';

const INFO = {
  documents: ['STERILISATION_PROOF'],
  questions: ['Imported or local?'],
  message: 'Please send these',
  deadlineDays: 7,
};

describe('AdminApplicationsController decisions', () => {
  let app: INestApplication;
  const user: TokenUser = { id: 'admin-1', type: 'admin', role: RoleName.SUPER_ADMIN };

  beforeAll(async () => {
    ({ app } = await createAdminApplicationsApp(user));
  });
  afterAll(() => app.close());
  beforeEach(() => {
    jest.resetAllMocks();
    Object.assign(user, { type: 'admin', role: RoleName.SUPER_ADMIN });
    prismaMock.$transaction.mockImplementation((arg) =>
      (arg as (p: typeof prismaMock) => Promise<unknown>)(prismaMock),
    );
    prismaMock.application.updateMany.mockResolvedValue({ count: 1 });
    prismaMock.pet.updateMany.mockResolvedValue({ count: 1 });
    prismaMock.application.findFirst.mockResolvedValue({ ...adminApplicationRow, petId: 'pet-9' });
  });

  const post = (path: string, body?: object): request.Test =>
    request(app.getHttpServer()).post(`/v1/admin/applications/app-1/${path}`).send(body);
  // calls[0] closes overdue requests; calls[1] is the guarded transition
  const transition = (): unknown => prismaMock.application.updateMany.mock.calls[1][0];

  it('rejects client tokens on every decision', async () => {
    user.type = 'client';
    await post('approve').expect(403);
    await post('reject', { reason: 'no' }).expect(403);
    await post('request-info', INFO).expect(403);
    await request(app.getHttpServer())
      .put('/v1/admin/applications/app-1/notes')
      .send({ notes: 'x' })
      .expect(403);
    expect(prismaMock.application.updateMany).not.toHaveBeenCalled();
  });

  it('approves only a pending application and issues the licence', async () => {
    await post('approve').expect(200);
    expect(transition()).toMatchObject({
      where: { id: 'app-1', status: { in: ['PENDING'] } },
      data: { status: 'APPROVED', decidedById: 'admin-1', decidedAt: expect.any(Date) },
    });
    const { where, data } = prismaMock.pet.updateMany.mock.calls[0][0];
    expect(where).toEqual({ id: 'pet-9', licenceNumber: null });
    expect(data.licenceNumber).toMatch(/^PL-LIC-\d{4}-00012$/);
    const years = data.licenceExpiresAt.getUTCFullYear() - data.licenceIssuedAt.getUTCFullYear();
    expect(years).toBe(3);
  });

  it('gives 409 to the admin who decides second, and 404 for an unknown id', async () => {
    prismaMock.application.updateMany.mockResolvedValue({ count: 0 });
    await post('approve').expect(409);
    await post('reject', { reason: 'no' }).expect(409);
    await post('request-info', INFO).expect(409);
    expect(prismaMock.pet.updateMany).not.toHaveBeenCalled();
    expect(prismaMock.infoRequest.create).not.toHaveBeenCalled();
    prismaMock.application.findFirst.mockResolvedValue(null);
    await post('approve').expect(404);
  });

  it('does not overwrite an existing licence', async () => {
    prismaMock.pet.updateMany.mockResolvedValue({ count: 0 });
    await post('approve').expect(409);
  });

  it('rejects with a reason, pending or waiting for the applicant', async () => {
    await post('reject', { reason: ' Blurred record ' }).expect(200);
    expect(transition()).toMatchObject({
      where: { status: { in: ['PENDING', 'INFO_REQUIRED'] } },
      data: { status: 'REJECTED', rejectionReason: 'Blurred record', decidedById: 'admin-1' },
    });
    await post('reject', { reason: '  ' }).expect(400);
    await post('reject', {}).expect(400);
  });

  it('requests information with a deadline', async () => {
    await post('request-info', INFO).expect(200);
    const { data } = prismaMock.infoRequest.create.mock.calls[0][0];
    expect(data).toMatchObject({ applicationId: 'app-1', createdById: 'admin-1' });
    const days = (data.respondBy.getTime() - Date.now()) / 86_400_000;
    expect(Math.round(days)).toBe(7);
    expect(transition()).toMatchObject({
      where: { status: { in: ['PENDING'] } },
      data: { status: 'INFO_REQUIRED', respondBy: data.respondBy },
    });
  });

  it.each([
    { ...INFO, documents: [], questions: [] },
    { ...INFO, deadlineDays: 5 },
    { ...INFO, documents: ['PHOTO'] },
    { ...INFO, questions: [''] },
    { ...INFO, message: ' ' },
  ])('rejects a bad request for information %#', async (body) => {
    await post('request-info', body).expect(400);
  });

  it('counts a line break as one character in message, reason and notes', async () => {
    const text = (length: number): string => `${'a'.repeat(length - 2)}\r\nb`;
    await post('request-info', { ...INFO, message: text(1000) }).expect(200);
    expect(prismaMock.infoRequest.create.mock.calls[0][0].data.message).not.toContain('\r');
    await post('reject', { reason: text(500) }).expect(200);
    await request(app.getHttpServer())
      .put('/v1/admin/applications/app-1/notes')
      .send({ notes: text(2000) })
      .expect(200);
  });

  it('stores a repeated question once', async () => {
    await post('request-info', { ...INFO, questions: ['Same?', ' Same? ', 'Other?'] }).expect(200);
    const { data } = prismaMock.infoRequest.create.mock.calls[0][0];
    expect(data.questions).toEqual(['Same?', 'Other?']);
  });

  it('saves review notes', async () => {
    await request(app.getHttpServer())
      .put('/v1/admin/applications/app-1/notes')
      .send({ notes: '' })
      .expect(200);
    expect(prismaMock.application.updateMany).toHaveBeenCalledWith({
      where: { id: 'app-1' },
      data: { reviewNotes: null },
    });
  });
});
