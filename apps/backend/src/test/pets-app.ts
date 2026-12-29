import { INestApplication, Type, VersioningType } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { AuthenticatedUser } from '@petlanka/types';
import { PetsService } from '../modules/pets/pets.service';
import { validationPipe } from '../validation-pipe';
import { prismaMockProvider } from './prisma-mock';

export type TokenUser = AuthenticatedUser;

export const petRow = {
  id: 'pet-1',
  name: 'Simba',
  species: 'Cat',
  breed: 'Domestic Shorthair',
  colour: 'Ginger',
  sex: 'Female',
  sterilised: true,
  dob: new Date('2020-03-15'),
  microchip: 'LK900112233445',
  city: 'Dehiwala',
  district: 'Colombo',
  licenceNumber: 'PL-CT-2000-00842',
  licenceType: 'ONE_YEAR',
  licenceIssuedAt: new Date('1999-01-31'),
  licenceExpiresAt: new Date('2000-01-31'),
  createdAt: new Date('2024-01-10'),
  owner: { id: 'user-1', fullName: 'Kasun Perera' },
};

/** `user` stands in for passport and may be mutated between requests; real guards still run. */
export async function createPetsApp(
  controller: Type<unknown>,
  user: TokenUser,
): Promise<INestApplication> {
  const module = await Test.createTestingModule({
    controllers: [controller],
    providers: [PetsService, prismaMockProvider],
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
