import { INestApplication } from '@nestjs/common';
import { districts } from '@petlanka/types';
import { RoleName } from '@petlanka/types';
import request from 'supertest';
import { createAdminApp } from '../../../test/admin-app';
import { TokenUser } from '../../../test/pets-app';
import { prismaMock } from '../../../test/prisma-mock';
import { settingRow } from '../../../test/settings-row';
import { SettingsService } from '../../settings/settings.service';
import { AdminSettingsController } from './admin-settings.controller';

const url = '/v1/admin/settings';
const body = {
  organisationName: ' PetLanka Western ',
  supportEmail: 'help@petlanka.lk',
  supportPhone: '+94 11 234 5678',
  officeHours: 'Mon-Fri',
  districts: ['Colombo', 'Gampaha'],
  fees: {
    ONE_YEAR: { sterilised: 1600, unsterilised: 2600 },
    THREE_YEAR: { sterilised: 4100, unsterilised: 6800 },
  },
};

describe('AdminSettingsController', () => {
  let app: INestApplication;
  const user: TokenUser = { id: 'me', type: 'admin', role: RoleName.SUPER_ADMIN };

  beforeAll(async () => {
    app = await createAdminApp(AdminSettingsController, [SettingsService], user);
  });
  afterAll(() => app.close());
  beforeEach(() => {
    jest.resetAllMocks();
    user.type = 'admin';
    user.role = RoleName.SUPER_ADMIN;
    prismaMock.setting.upsert.mockResolvedValue(settingRow);
  });

  const http = (): ReturnType<typeof request> => request(app.getHttpServer());

  it('returns the defaults before anything is saved', async () => {
    const res = await http().get(url).expect(200);
    expect(res.body).toMatchObject({
      organisationName: 'PetLanka',
      supportEmail: '',
      fees: {
        ONE_YEAR: { sterilised: 1500, unsterilised: 2500 },
        THREE_YEAR: { sterilised: 4050, unsterilised: 6750 },
      },
    });
    expect(res.body.districts).toHaveLength(districts.length);
  });

  it('saves every field and records who did', async () => {
    const res = await http().put(url).send(body).expect(200);
    expect(res.body.fees).toEqual(body.fees);
    const { create, update, where } = prismaMock.setting.upsert.mock.calls[0][0];
    expect(where).toEqual({ id: 1 });
    expect(update).toMatchObject({
      organisationName: 'PetLanka Western',
      feeThreeYearUnsterilised: 6800,
      updatedById: 'me',
    });
    expect(create).toEqual({ ...update, id: 1 });
  });

  it('accepts empty support details', async () => {
    const empty = { ...body, supportEmail: '', supportPhone: '', officeHours: '' };
    await http().put(url).send(empty).expect(200);
  });

  const fees = (sterilised: unknown): object => ({
    fees: { ...body.fees, ONE_YEAR: { sterilised, unsterilised: 2600 } },
  });

  it.each<object>([
    { organisationName: '  ' },
    { organisationName: 'x'.repeat(101) },
    { supportEmail: 'nope' },
    { supportPhone: 'call me' },
    { supportPhone: '-------' },
    { supportPhone: '()()()()' },
    { supportPhone: '+94 (1) - 2' },
    { supportEmail: 'a@b.c' },
    { supportEmail: 'a..b@petlanka.lk' },
    { supportEmail: 'a@-petlanka.lk' },
    { officeHours: 'x'.repeat(101) },
    { districts: [] },
    { districts: ['Atlantis'] },
    { districts: ['Colombo', 'Colombo'] },
    fees(0),
    fees(12.5),
    fees('1600'),
    fees(1_000_001),
    { fees: { ONE_YEAR: body.fees.ONE_YEAR } },
    { fees: null },
    { fees: [] },
    { updatedById: 'other' },
    { supportEmail: undefined },
  ])('returns 400 for %p', async (change) => {
    await http().put(url).send({ ...body, ...change }).expect(400);
    expect(prismaMock.setting.upsert).not.toHaveBeenCalled();
  });

  it.each([RoleName.ADMIN, RoleName.MODERATOR])('lets %s read but not change', async (role) => {
    user.role = role;
    await http().get(url).expect(200);
    await http().put(url).send(body).expect(403);
    expect(prismaMock.setting.upsert).not.toHaveBeenCalled();
  });

  it('rejects a client token', async () => {
    user.type = 'client';
    await http().get(url).expect(403);
    await http().put(url).send(body).expect(403);
  });
});
