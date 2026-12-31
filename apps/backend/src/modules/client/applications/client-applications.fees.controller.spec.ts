import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { applicationRow, createApplicationsApp } from '../../../test/applications-app';
import { TokenUser } from '../../../test/pets-app';
import { prismaMock } from '../../../test/prisma-mock';
import { settingRow } from '../../../test/settings-row';

const fields = {
  submissionId: '3f0c1d0e-1111-4222-8333-944445555666',
  name: 'Milo',
  species: 'Dog',
  breed: 'Labrador',
  colour: 'Golden',
  sex: 'Male',
  sterilised: 'false',
  dob: '2024-03-04',
  microchip: 'LK900119284471',
  licenceType: 'THREE_YEAR',
  paymentMethod: 'CARD',
};

describe('ClientApplicationsController submit with saved settings', () => {
  let app: INestApplication;
  const user: TokenUser = { id: 'user-1', type: 'client' };

  beforeAll(async () => {
    ({ app } = await createApplicationsApp(user));
  });
  afterAll(() => app.close());
  beforeEach(() => {
    jest.resetAllMocks();
    const profile = { fullName: 'Kasun Perera', city: 'Dehiwala', district: 'Colombo' };
    prismaMock.user.findUnique.mockResolvedValue(profile);
    prismaMock.setting.findUnique.mockResolvedValue(settingRow);
    prismaMock.application.create.mockResolvedValue(applicationRow);
    prismaMock.$transaction.mockImplementation((arg) =>
      (arg as (p: typeof prismaMock) => Promise<unknown>)(prismaMock),
    );
  });

  const submit = (change: Record<string, string> = {}): request.Test =>
    request(app.getHttpServer())
      .post('/v1/client/applications')
      .field({ ...fields, ...change })
      .attach('vaccination', Buffer.from('%PDF-1.7\nrecord'), 'v.pdf');

  it('charges the saved fee', async () => {
    await submit({ expectedFee: '6800' }).expect(201);
    expect(prismaMock.application.create.mock.calls[0][0].data.feeAmount).toBe(6800);
  });

  it('refuses when the applicant was shown another fee', async () => {
    const res = await submit({ expectedFee: '6750' }).expect(409);
    expect(res.body.message).toBe('The licence fee has changed, check it and submit again');
    expect(prismaMock.application.create).not.toHaveBeenCalled();
  });

  it('keeps the recorded fee when a sent application is repeated', async () => {
    prismaMock.application.findFirst.mockResolvedValue(applicationRow);
    const res = await submit({ expectedFee: '4050' }).expect(201);
    expect(res.body.fee).toBe(4050);
  });

  it('refuses a district where applications are closed', async () => {
    const res = await submit({ city: 'Kandy', district: 'Kandy' }).expect(400);
    expect(res.body.message).toBe('Applications are not open for this district');
    expect(prismaMock.application.create).not.toHaveBeenCalled();
  });

  it('notifies the owner and assigners once the application is saved', async () => {
    prismaMock.application.findMany.mockResolvedValue([
      { id: 'app-1', ownerId: 'user-1', petId: 'pet-9' },
    ]);
    prismaMock.admin.findMany.mockResolvedValue([{ id: 'boss' }]);
    await submit().expect(201);
    expect(prismaMock.notification.createMany.mock.calls[0][0].data).toHaveLength(2);
  });
});
