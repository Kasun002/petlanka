import { readdirSync } from 'node:fs';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { applicationRow, createApplicationsApp } from '../../../test/applications-app';
import { TokenUser } from '../../../test/pets-app';
import { prismaMock } from '../../../test/prisma-mock';

const fields = {
  submissionId: '3f0c1d0e-1111-4222-8333-944445555666',
  name: 'Milo',
  species: 'Dog',
  breed: 'Beagle',
  colour: 'Brown',
  sex: 'Male',
  sterilised: 'true',
  dob: '2024-03-04',
  microchip: 'lk900119284471',
  licenceType: 'ONE_YEAR',
  paymentMethod: 'CARD',
};

describe('ClientApplicationsController applying again', () => {
  let app: INestApplication;
  let uploadDir: string;
  const user: TokenUser = { id: 'user-1', type: 'client' };

  beforeAll(async () => {
    ({ app, uploadDir } = await createApplicationsApp(user));
  });
  afterAll(() => app.close());
  beforeEach(() => {
    jest.resetAllMocks();
    prismaMock.$transaction.mockImplementation((arg) =>
      (arg as (p: typeof prismaMock) => Promise<unknown>)(prismaMock),
    );
    prismaMock.user.findUnique.mockResolvedValue({
      fullName: 'Kasun Perera',
      city: 'Dehiwala',
      district: 'Colombo',
    });
    prismaMock.application.findFirst.mockResolvedValue(null);
    prismaMock.application.create.mockResolvedValue(applicationRow);
    prismaMock.pet.findFirst.mockResolvedValue({ id: 'pet-9' });
    prismaMock.pet.updateMany.mockResolvedValue({ count: 1 });
    prismaMock.application.findMany.mockResolvedValue([{ status: 'REJECTED' }]);
  });

  const submit = (): request.Test =>
    request(app.getHttpServer())
      .post('/v1/client/applications')
      .field(fields)
      .attach('vaccination', Buffer.from('%PDF-1.7'), 'a.pdf');

  it.each([['REJECTED'], ['CLOSED']])('reuses the own unlicensed pet after %s', async (status) => {
    prismaMock.application.findMany.mockResolvedValue([{ status }, { status: 'REJECTED' }]);
    await submit().expect(201);
    const { where, data } = prismaMock.pet.updateMany.mock.calls[0][0];
    expect(where).toEqual({ id: 'pet-9', ownerId: 'user-1', licenceNumber: null });
    expect(data).toMatchObject({ name: 'Milo', breed: 'Beagle', city: 'Dehiwala' });
    expect(data).not.toHaveProperty('ownerId');
    expect(prismaMock.application.create.mock.calls[0][0].data.pet).toEqual({
      connect: { id: 'pet-9' },
    });
    // the pet row is locked before the other applications are looked at
    expect(prismaMock.pet.updateMany.mock.invocationCallOrder[0]).toBeLessThan(
      prismaMock.application.findMany.mock.invocationCallOrder[0]!,
    );
  });

  it.each<[string, number, object[]]>([
    ['another owner or a licensed pet', 0, [{ status: 'REJECTED' }]],
    ['an application still open', 1, [{ status: 'PENDING' }]],
    ['one waiting for the applicant', 1, [{ status: 'REJECTED' }, { status: 'INFO_REQUIRED' }]],
    ['a pet never applied for', 1, []],
  ])('returns 409 and keeps no file for %s', async (_name, count, applications) => {
    const before = readdirSync(uploadDir).length;
    prismaMock.pet.updateMany.mockResolvedValue({ count });
    prismaMock.application.findMany.mockResolvedValue(applications);
    const res = await submit().expect(409);
    expect(res.body.message).toBe('This microchip number is already registered');
    expect(prismaMock.application.create).not.toHaveBeenCalled();
    expect(readdirSync(uploadDir)).toHaveLength(before);
  });

  it('gives a concurrent double submit the first application', async () => {
    prismaMock.application.findMany.mockResolvedValue([{ status: 'PENDING' }]);
    prismaMock.application.findFirst.mockResolvedValueOnce(null).mockResolvedValue(applicationRow);
    await submit().expect(201);
    expect(prismaMock.application.create).not.toHaveBeenCalled();
  });
});
