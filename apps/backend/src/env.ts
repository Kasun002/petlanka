/** Fails the boot rather than the first request. */
export function validateEnv(env: Record<string, unknown>): Record<string, unknown> {
  const text = (name: string): string => String(env[name] ?? '');
  const missing = ['DATABASE_URL', 'JWT_SECRET'].filter((name) => !text(name));
  if (missing.length) throw new Error(`Missing environment variables: ${missing.join(', ')}`);
  const secret = text('JWT_SECRET');
  // the example files say "change-me"
  if (env['NODE_ENV'] === 'production' && (secret.length < 32 || /change|secret/i.test(secret))) {
    throw new Error('JWT_SECRET must be a random value of at least 32 characters in production');
  }
  return env;
}
