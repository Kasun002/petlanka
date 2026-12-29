import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { INestApplication, VersioningType } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { ThrottlerModule } from '@nestjs/throttler';
import { ApplicationsService } from '../modules/applications/applications.service';
import { DocumentStorage } from '../modules/applications/document-storage';
import { ApplicationResponseService } from '../modules/applications/application-response.service';
import { ClientApplicationsController } from '../modules/client/applications/client-applications.controller';
import { validationPipe } from '../validation-pipe';
import { TokenUser } from './pets-app';
import { prismaMockProvider } from './prisma-mock';

/** Files go to a fresh temp folder. `env` and `user` may be mutated between requests. */
export async function createApplicationsApp(
  user: TokenUser,
): Promise<{ app: INestApplication; env: Record<string, string>; uploadDir: string }> {
  const uploadDir = mkdtempSync(join(tmpdir(), 'petlanka-uploads-'));
  const env: Record<string, string> = { UPLOAD_DIR: uploadDir, NODE_ENV: 'test' };
  const module = await Test.createTestingModule({
    imports: [ThrottlerModule.forRoot([{ ttl: 60_000, limit: 1000 }])],
    controllers: [ClientApplicationsController],
    providers: [
      ApplicationsService,
      ApplicationResponseService,
      DocumentStorage,
      prismaMockProvider,
      { provide: ConfigService, useValue: { get: (key: string): string | undefined => env[key] } },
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
  return { app, env, uploadDir };
}

export const applicationRow = {
  id: 'app-1',
  seq: 12,
  status: 'PENDING',
  licenceType: 'THREE_YEAR',
  feeAmount: 4050,
  paymentMethod: 'CARD',
  mockPayment: true,
  paidAt: new Date('2026-05-01T04:00:00Z'),
  createdAt: new Date('2026-05-01T04:00:00Z'),
  updatedAt: new Date('2026-05-01T04:00:00Z'),
  pet: { id: 'pet-9', name: 'Milo', species: 'Dog' },
  documents: [
    {
      id: 'doc-1',
      kind: 'VACCINATION',
      mimeType: 'application/pdf',
      size: 12,
      infoRequestId: null,
    },
  ],
  decidedAt: null,
  rejectionReason: null,
  infoRequests: [],
};
