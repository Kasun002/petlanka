import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createAdminApp } from '../../../test/admin-app';
import { TokenUser } from '../../../test/pets-app';
import { prismaMock } from '../../../test/prisma-mock';
import { settingRow } from '../../../test/settings-row';
import { SettingsService } from '../../settings/settings.service';
import { ClientSettingsController } from './client-settings.controller';

describe('ClientSettingsController', () => {
  let app: INestApplication;
  const user: TokenUser = { id: 'user-1', type: 'client' };

  beforeAll(async () => {
    app = await createAdminApp(ClientSettingsController, [SettingsService], user);
  });
  afterAll(() => app.close());

  it('returns the saved settings without internal fields, to clients only', async () => {
    prismaMock.setting.findUnique.mockResolvedValue({ ...settingRow, updatedById: 'me' });
    const res = await request(app.getHttpServer()).get('/v1/client/settings').expect(200);
    expect(res.body.fees.ONE_YEAR).toEqual({ sterilised: 1600, unsterilised: 2600 });
    expect(res.body).not.toHaveProperty('updatedById');
    expect(res.body).not.toHaveProperty('id');
    user.type = 'admin';
    await request(app.getHttpServer()).get('/v1/client/settings').expect(403);
  });
});
