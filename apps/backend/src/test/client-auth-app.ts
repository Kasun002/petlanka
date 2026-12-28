import { Test, TestingModule } from '@nestjs/testing';
import { ExecutionContext, INestApplication, ValidationPipe, VersioningType } from '@nestjs/common';
import { ClientAuthController } from '../modules/client/auth/client-auth.controller';
import { AuthService } from '../modules/auth/auth.service';
import { JwtGuard } from '../modules/auth/guards/jwt.guard';
import { prismaMockProvider } from './prisma-mock';

export const authMock = {
  generateOtp: jest.fn(),
  verifyOtp: jest.fn(),
  issueTokens: jest.fn(),
  refreshTokens: jest.fn(),
  revokeRefreshToken: jest.fn(),
};

// Sets req.user so @CurrentUser() works in protected routes
export const mockJwtGuard = {
  canActivate: jest.fn().mockImplementation((ctx: ExecutionContext): boolean => {
    ctx.switchToHttp().getRequest().user = { id: 'user-1', type: 'client' };
    return true;
  }),
};

export async function createClientAuthApp(): Promise<INestApplication> {
  const module: TestingModule = await Test.createTestingModule({
    controllers: [ClientAuthController],
    providers: [{ provide: AuthService, useValue: authMock }, prismaMockProvider],
  })
    .overrideGuard(JwtGuard)
    .useValue(mockJwtGuard)
    .compile();

  const app = module.createNestApplication();
  app.enableVersioning({ type: VersioningType.URI });
  app.useGlobalPipes(new ValidationPipe({ whitelist: true }));
  await app.init();
  return app;
}
