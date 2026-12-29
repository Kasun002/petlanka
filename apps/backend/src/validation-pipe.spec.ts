import { BadRequestException } from '@nestjs/common';
import type { ArgumentMetadata } from '@nestjs/common';
import { validationPipe } from './validation-pipe';

describe('validationPipe NUL bytes', () => {
  const run = (value: unknown, type: ArgumentMetadata['type']): Promise<unknown> =>
    validationPipe().transform(value, { type });

  it.each<[ArgumentMetadata['type'], unknown]>([
    ['param', { id: 'a\0' }],
    ['query', { petId: ['ok', '\0'] }],
    ['body', { name: 'Mi\0lo' }],
    ['body', { a: { b: [{ c: '\0' }] } }],
    ['body', '\0'],
  ])('rejects one in the %s %j', async (type, value) => {
    await expect(run(value, type)).rejects.toThrow(BadRequestException);
  });

  it('passes clean and deeply nested input without overflowing', async () => {
    let deep: unknown = 'x';
    for (let i = 0; i < 50_000; i++) deep = [deep];
    await expect(run({ deep }, 'body')).resolves.toBeDefined();
  });

  it('leaves custom decorator values such as uploaded files alone', async () => {
    const files = { photo: [{ buffer: Buffer.from([0]), originalname: '\0' }] };
    await expect(run(files, 'custom')).resolves.toBe(files);
  });
});
