import { ArgumentMetadata, BadRequestException, ValidationPipe } from '@nestjs/common';

/** Postgres cannot store or compare a NUL byte, so one anywhere in the input is a client error. */
function hasNul(input: unknown): boolean {
  // a stack, not recursion: a deeply nested body must not overflow
  const pending = [input];
  while (pending.length > 0) {
    const value = pending.pop();
    if (typeof value === 'string' && value.includes('\0')) return true;
    if (typeof value === 'object' && value !== null) {
      for (const child of Object.values(value)) pending.push(child);
    }
  }
  return false;
}

class InputValidationPipe extends ValidationPipe {
  override async transform(value: unknown, metadata: ArgumentMetadata): Promise<unknown> {
    // custom decorators carry the user and uploaded file buffers, not request text
    if (metadata.type !== 'custom' && hasNul(value)) {
      throw new BadRequestException('Input must not contain NUL characters');
    }
    return super.transform(value, metadata);
  }
}

/** Shared by main.ts and controller specs so tests validate like production. */
export const validationPipe = (): ValidationPipe =>
  new InputValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true });
