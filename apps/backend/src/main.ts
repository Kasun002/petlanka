import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import helmet from 'helmet';
import { VersioningType } from '@nestjs/common';
import { AppModule } from './app.module';
import { validationPipe } from './validation-pipe';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  // security headers
  app.use(helmet());

  // number of reverse proxies in front; without it they all share one rate limit
  const proxies = Number(process.env['TRUST_PROXY']) || 0;
  if (proxies) app.set('trust proxy', proxies);

  // Global API prefix
  app.setGlobalPrefix('api');

  // URI-based versioning: /api/v1/...
  app.enableVersioning({
    type: VersioningType.URI,
  });

  // DTO validation
  app.useGlobalPipes(validationPipe());

  // CORS — allow local FE dev servers; set CORS_ORIGINS to real domains in production
  const corsOrigins = (process.env['CORS_ORIGINS'] ?? '').split(',').filter(Boolean);
  app.enableCors({ origin: corsOrigins, credentials: true });

  // Graceful shutdown
  app.enableShutdownHooks();

  const port = process.env['PORT'] ?? 3000;
  await app.listen(port);
}

bootstrap();
