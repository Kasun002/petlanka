import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { applicationRow, createApplicationsApp } from '../../../test/applications-app';
import { TokenUser } from '../../../test/pets-app';
import { prismaMock } from '../../../test/prisma-mock';

const PDF = Buffer.from('%PDF-1.7\nrecord');
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2]);
const JPG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2]);
const fields = {
  submissionId: '3f0c1d0e-1111-4222-8333-944445555666',
  name: ' Milo ',
  species: 'Dog',
  breed: 'Labrador',
  colour: 'Golden',
  sex: 'Male',
  sterilised: 'false',
  dob: '2024-03-04',
  microchip: 'lk900119284471',
  licenceType: 'THREE_YEAR',
  paymentMethod: 'CARD',
};
type Files = Record<string, Buffer>;

describe('ClientApplicationsController submit', () => {
  let app: INestApplication;
  let env: Record<string, string>;
  let uploadDir: string;
  const user: TokenUser = { id: 'user-1', type: 'client' };

  beforeAll(async () => {
    ({ app, env, uploadDir } = await createApplicationsApp(user));
  });
  afterAll(() => app.close());
  beforeEach(() => {
    jest.resetAllMocks();
    user.type = 'client';
    env['NODE_ENV'] = 'test';
    const profile = { fullName: 'Kasun Perera', city: 'Dehiwala', district: 'Colombo' };
    prismaMock.user.findUnique.mockResolvedValue(profile);
    prismaMock.application.findFirst.mockResolvedValue(null);
    prismaMock.pet.findFirst.mockResolvedValue(null);
    prismaMock.application.create.mockResolvedValue(applicationRow);
    prismaMock.$transaction.mockImplementation((arg) =>
      (arg as (p: typeof prismaMock) => Promise<unknown>)(prismaMock),
    );
    // a registered microchip is not reclaimable unless a test says so
    prismaMock.pet.updateMany.mockResolvedValue({ count: 0 });
  });

  const submit = (
    body: Record<string, string> = fields,
    files: Files = { vaccination: PDF, photo: PNG },
  ): request.Test => {
    const req = request(app.getHttpServer()).post('/v1/client/applications').field(body);
    for (const [name, data] of Object.entries(files)) req.attach(name, data, `${name}.bin`);
    return req;
  };
  const stored = (): number => readdirSync(uploadDir).length;

  it('creates the pet and a paid application with server-side fee and stored files', async () => {
    const res = await submit().expect(201);
    expect(res.body).toMatchObject({ number: 'PL-APP-2026-00012', status: 'PENDING' });
    const { data } = prismaMock.application.create.mock.calls[0][0];
    expect(data).toMatchObject({ owner: { connect: { id: 'user-1' } }, feeAmount: 6750, mockPayment: true });
    expect(data.pet.create).toMatchObject({
      ownerId: 'user-1',
      name: 'Milo',
      sterilised: false,
      microchip: 'LK900119284471',
      city: 'Dehiwala',
      district: 'Colombo',
    });
    expect(data.pet.create).not.toHaveProperty('licenceNumber');
    const [photo, vaccination] = [...data.documents.create].sort((a, b) =>
      a.kind.localeCompare(b.kind),
    );
    expect(photo).toMatchObject({ kind: 'PHOTO', mimeType: 'image/png', size: PNG.length });
    expect(vaccination).toMatchObject({ kind: 'VACCINATION', mimeType: 'application/pdf' });
    expect(photo.storedName).toMatch(/^[0-9a-f-]{36}\.png$/);
    expect(readFileSync(join(uploadDir, vaccination.storedName))).toEqual(PDF);
  });

  it.each([
    ['true', 'ONE_YEAR', 1500],
    ['true', 'THREE_YEAR', 4050],
    ['false', 'ONE_YEAR', 2500],
    ['false', 'THREE_YEAR', 6750],
  ])('charges sterilised=%s %s as Rs. %i', async (sterilised, licenceType, fee) => {
    await submit({ ...fields, sterilised, licenceType }).expect(201);
    expect(prismaMock.application.create.mock.calls[0][0].data.feeAmount).toBe(fee);
  });

  it('accepts a JPG without a photo, and another place where the pet is kept', async () => {
    const body = { ...fields, city: 'Kandy', district: 'Kandy' };
    await submit(body, { vaccination: JPG }).expect(201);
    const { data } = prismaMock.application.create.mock.calls[0][0];
    expect(data.pet.create).toMatchObject({ city: 'Kandy', district: 'Kandy' });
    expect(data.documents.create).toHaveLength(1);
  });

  it('returns the first application when the same submission is sent again', async () => {
    const before = stored();
    prismaMock.application.findFirst.mockResolvedValue(applicationRow);
    await submit().expect(201);
    expect(prismaMock.application.findFirst.mock.calls[0][0].where).toEqual({
      ownerId: 'user-1',
      submissionId: fields.submissionId,
    });
    expect(prismaMock.application.create).not.toHaveBeenCalled();
    expect(stored()).toBe(before);
  });

  it('returns 409 for a registered microchip', async () => {
    prismaMock.pet.findFirst.mockResolvedValue({ id: 'pet-2' });
    const res = await submit().expect(409);
    expect(res.body.message).toBe('This microchip number is already registered');
    expect(prismaMock.application.create).not.toHaveBeenCalled();
  });

  it('on a unique-constraint race removes its files and returns the winner', async () => {
    const before = stored();
    prismaMock.application.create.mockRejectedValue({ code: 'P2002' });
    prismaMock.application.findFirst.mockResolvedValueOnce(null).mockResolvedValue(applicationRow);
    await submit().expect(201);
    expect(stored()).toBe(before);
    prismaMock.application.findFirst.mockResolvedValue(null);
    prismaMock.pet.findFirst.mockResolvedValueOnce(null).mockResolvedValue({ id: 'pet-2' });
    await submit().expect(409);
    expect(stored()).toBe(before);
  });

  it.each<[string, Files, number]>([
    ['no vaccination record', { photo: PNG }, 400],
    ['a disguised file', { vaccination: Buffer.from('<html></html>') }, 400],
    ['a PDF as photo', { vaccination: PDF, photo: PDF }, 400],
    ['an unknown file field', { vaccination: PDF, nic: PDF }, 400],
    ['an oversized file', { vaccination: Buffer.concat([PDF, Buffer.alloc(4 << 20)]) }, 413],
  ])('rejects %s', async (_name, files, status) => {
    const before = stored();
    const res = await submit(fields, files).expect(status);
    expect(res.body.message).toEqual(expect.any(String));
    expect(prismaMock.application.create).not.toHaveBeenCalled();
    expect(stored()).toBe(before);
  });

  it.each<Record<string, string>>([
    { fee: '1' },
    { ownerId: 'user-2' },
    { submissionId: 'x' },
    { name: '   ' },
    { sterilised: 'yes' },
    { dob: '2999-01-01' },
    { dob: '2024-02-31' },
    { microchip: '<script>' },
    { licenceType: 'FOREVER' },
    { paymentMethod: 'CASH' },
    { city: 'Kandy' },
    { city: 'Kandy', district: 'Colombo' },
  ])('returns 400 for %p', async (change) => {
    await submit({ ...fields, ...change }).expect(400);
    expect(prismaMock.application.create).not.toHaveBeenCalled();
  });

  it('asks for a completed profile', async () => {
    prismaMock.user.findUnique.mockResolvedValue({ fullName: null, city: null, district: null });
    const res = await submit().expect(400);
    expect(res.body.message).toBe('Complete your profile before applying');
  });

  it('refuses the mock payment in production', async () => {
    env['NODE_ENV'] = 'production';
    await submit().expect(503);
    expect(prismaMock.application.create).not.toHaveBeenCalled();
  });

  it('rejects an admin token', async () => {
    user.type = 'admin';
    await submit().expect(403);
    expect(prismaMock.application.create).not.toHaveBeenCalled();
  });
});
