import { ValidationPipe } from '@nestjs/common';

/** Shared by main.ts and controller specs so tests validate like production. */
export const validationPipe = (): ValidationPipe =>
  new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true });
