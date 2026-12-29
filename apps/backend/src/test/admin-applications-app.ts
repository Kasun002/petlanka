import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { INestApplication, VersioningType } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { AdminApplicationsController } from '../modules/admin/applications/admin-applications.controller';
import { AdminApplicationsService } from '../modules/applications/admin-applications.service';
import { ApplicationReviewService } from '../modules/applications/application-review.service';
import { DocumentStorage } from '../modules/applications/document-storage';
import { validationPipe } from '../validation-pipe';
import { applicationRow } from './applications-app';
import { petRow, TokenUser } from './pets-app';
import { prismaMockProvider } from './prisma-mock';

export async function createAdminApplicationsApp(
  user: TokenUser,
): Promise<{ app: INestApplication; uploadDir: string }> {
  const uploadDir = mkdtempSync(join(tmpdir(), 'petlanka-uploads-'));
  const module = await Test.createTestingModule({
    controllers: [AdminApplicationsController],
    providers: [
      AdminApplicationsService,
      ApplicationReviewService,
      DocumentStorage,
      prismaMockProvider,
      { provide: ConfigService, useValue: { get: (): string => uploadDir } },
    ],
  }).compile();
  const app = module.createNestApplication();
  app.use((req: { user?: object }, _res: unknown, next: () => void) => {
    req.user = { ...user };
    next();
  });
  app.enableVersioning({ type: VersioningType.URI });
  app.useGlobalPipes(validationPipe());
  await app.init();
  return { app, uploadDir };
}

export const adminApplicationRow = {
  ...applicationRow,
  pet: {
    ...petRow,
    id: 'pet-9',
    name: 'Milo',
    licenceNumber: null,
    licenceType: null,
    licenceIssuedAt: null,
    licenceExpiresAt: null,
  },
  owner: {
    id: 'user-1',
    fullName: 'Kasun Perera',
    nic: '199012345678',
    phone: '+94770000001',
    email: null,
    streetAddress: '1 Test Road',
    city: 'Dehiwala',
    district: 'Colombo',
    province: 'Western',
  },
  decidedBy: null,
  assignee: null,
  reviewNotes: 'internal only',
};
