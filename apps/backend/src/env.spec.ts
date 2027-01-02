import { validateEnv } from './env';

const ok = { DATABASE_URL: 'postgresql://x', JWT_SECRET: 'k'.repeat(32) };

describe('validateEnv', () => {
  it('accepts a complete production environment', () => {
    expect(() => validateEnv({ ...ok, NODE_ENV: 'production' })).not.toThrow();
  });

  it.each([
    { DATABASE_URL: '' },
    { JWT_SECRET: undefined },
    { NODE_ENV: 'production', JWT_SECRET: 'short' },
    { NODE_ENV: 'production', JWT_SECRET: 'change-me'.repeat(5) },
  ])('refuses %p', (bad) => {
    expect(() => validateEnv({ ...ok, ...bad })).toThrow();
  });
});
