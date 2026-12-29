import { INestApplication, Provider, Type, VersioningType } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { validationPipe } from '../validation-pipe';
import { TokenUser } from './pets-app';
import { prismaMockProvider } from './prisma-mock';

/** `user` stands in for passport and may be mutated between requests; real guards still run. */
export async function createAdminApp(
  controller: Type<unknown>,
  providers: Provider[],
  user: TokenUser,
): Promise<INestApplication> {
  const module = await Test.createTestingModule({
    controllers: [controller],
    providers: [...providers, prismaMockProvider],
  }).compile();
  const app = module.createNestApplication();
  app.use((req: { user?: object }, _res: unknown, next: () => void) => {
    req.user = { ...user };
    next();
  });
  app.enableVersioning({ type: VersioningType.URI });
  app.useGlobalPipes(validationPipe());
  await app.init();
  return app;
}
