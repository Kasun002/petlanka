import { execSync } from 'node:child_process';
import { test, expect } from '@playwright/test';
import { root, sql, type Tokens } from './f2-pets.helpers';
import * as h from './f3-apply.helpers';

test.skip(!process.env['QA_F3'], 'needs the docker compose stack; set QA_F3=1');

// Throwaway backends from the same image; only the containers named here are removed.
const start = async (name: string, port: number, env: string): Promise<string> => {
  execSync(
    `docker compose run -d --no-deps --name ${name} ${env} -p 127.0.0.1:${port}:3000 backend sh -c "pnpm db:generate && pnpm dev"`,
    { cwd: root, stdio: 'pipe' },
  );
  const base = `http://127.0.0.1:${port}/api/v1`;
  await expect
    .poll(
      () =>
        fetch(`${base}/client/health`).then(
          (r) => r.status,
          () => 0,
        ),
      { timeout: 90_000 },
    )
    .toBe(200);
  return base;
};
const stop = (name: string) => execSync(`docker rm -f ${name}`, { stdio: 'pipe' });

test('NODE_ENV=production refuses the mock payment', async ({ request }) => {
  test.setTimeout(150_000);
  const user: Tokens = await h.newClient(request);
  const sent = h.fields();
  expect((await h.submit(request, user, { ...sent, vaccination: h.vaccination() })).status()).toBe(
    201,
  );
  const base = await start('petlanka-qa-f3-prod', 3998, '-e NODE_ENV=production');
  try {
    const before = [h.stored().length, sql('select count(*) from "Pet";')];
    for (const data of [h.fields(), sent]) {
      const res = await h.submit(request, user, { ...data, vaccination: h.vaccination() }, base);
      expect(res.status()).toBe(503);
      expect((await res.json()).message).toBe('Online payment is not available yet');
    }
    expect([h.stored().length, sql('select count(*) from "Pet";')]).toEqual(before);
  } finally {
    stop('petlanka-qa-f3-prod');
  }
});

test('submissions are rate limited per IP', async ({ request }) => {
  test.setTimeout(150_000);
  const user = await h.newClient(request);
  const base = await start('petlanka-qa-f3-limit', 3997, '-e OTP_IP_LIMIT=3');
  try {
    const codes: number[] = [];
    for (let i = 0; i < 5; i += 1)
      codes.push(
        (
          await h.submit(request, user, { ...h.fields(), vaccination: h.vaccination() }, base)
        ).status(),
      );
    expect(codes).toEqual([201, 201, 201, 429, 429]);
  } finally {
    stop('petlanka-qa-f3-limit');
  }
});
