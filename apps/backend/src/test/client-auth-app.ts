import { ThrottlerModule } from '@nestjs/throttler';
import { Test, TestingModule } from '@nestjs/testing';
import { ExecutionContext, INestApplication, VersioningType } from '@nestjs/common';
import { ClientAuthController } from '../modules/client/auth/client-auth.controller';
import { AuthService } from '../modules/auth/auth.service';
import { JwtGuard } from '../modules/auth/guards/jwt.guard';
import { UsersService } from '../modules/users/users.service';
import { validationPipe } from '../validation-pipe';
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

export async function createClientAuthApp(ipLimit = 1000): Promise<INestApplication> {
  const module: TestingModule = await Test.createTestingModule({
    imports: [ThrottlerModule.forRoot([{ ttl: 60_000, limit: ipLimit }])],
    controllers: [ClientAuthController],
    providers: [{ provide: AuthService, useValue: authMock }, prismaMockProvider, UsersService],
  })
    .overrideGuard(JwtGuard)
    .useValue(mockJwtGuard)
    .compile();

  const app = module.createNestApplication();
  app.enableVersioning({ type: VersioningType.URI });
  app.useGlobalPipes(validationPipe());
  await app.init();
  return app;
}
