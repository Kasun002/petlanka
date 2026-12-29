import { execSync } from 'node:child_process';
import { expect, type APIRequestContext } from '@playwright/test';
import { bearer, root, type Tokens } from './f2-pets.helpers';
import { otpFor } from './f1-profile.helpers';

export const out = `${root}/qa-artifacts/f3-apply`;
export const api = 'http://localhost:3000/api/v1';
export const MB4 = 4 * 1024 * 1024;

const file = (magic: string, size: number) =>
  Buffer.concat([Buffer.from(magic, 'latin1'), Buffer.alloc(size, 0x20)]);
export const pdf = (size = 64) => file('%PDF-1.4\n', size);
export const png = (size = 64) => file('\x89PNG\r\n\x1a\n', size);
export const jpg = (size = 64) => file('\xff\xd8\xff\xe0', size);
export const part = (name: string, mimeType: string, buffer: Buffer) => ({
  name,
  mimeType,
  buffer,
});
export const vaccination = () => part('vaccination.pdf', 'application/pdf', pdf());

let n = 0;
export const chip = () => `QA3-${Date.now().toString(36)}-${(n += 1)}`.toUpperCase();

export const fields = (over: Record<string, string> = {}): Record<string, string> => ({
  submissionId: crypto.randomUUID(),
  name: 'Qa Biscuit',
  species: 'Dog',
  breed: 'Mixed',
  colour: 'Brown',
  sex: 'Male',
  sterilised: 'true',
  dob: '2024-03-04',
  microchip: chip(),
  licenceType: 'ONE_YEAR',
  paymentMethod: 'CARD',
  ...over,
});

export const submit = (
  request: APIRequestContext,
  t: Tokens | undefined,
  multipart: Record<string, string | ReturnType<typeof part>>,
  base = api,
) => request.post(`${base}/client/applications`, { multipart, ...(t ? bearer(t) : {}) });

/** A new made-up client; `complete` also fills the profile. */
export const newClient = async (request: APIRequestContext, complete = true): Promise<Tokens> => {
  const phone = `+9476${String(Math.floor(Math.random() * 1e7)).padStart(7, '0')}`;
  await request.post(`${api}/client/auth/otp/request`, { data: { phone } });
  const res = await request.post(`${api}/client/auth/otp/verify`, {
    data: { phone, code: await otpFor(phone) },
  });
  expect(res.ok(), `verify ${res.status()}`).toBeTruthy();
  const tokens = (await res.json()) as Tokens;
  if (complete) {
    const made = await request.post(`${api}/client/auth/register`, {
      ...bearer(tokens),
      data: {
        fullName: 'Qa Applicant',
        nic: `1990${String(Math.floor(Math.random() * 1e8)).padStart(8, '0')}`,
        province: 'Western',
        district: 'Colombo',
        city: 'Colombo 1',
        streetAddress: '12 Sample Lane',
      },
    });
    expect(made.status()).toBe(201);
  }
  return tokens;
};

export const stored = (): string[] =>
  execSync('docker compose exec -T backend ls -A /data/uploads', { cwd: root })
    .toString()
    .split('\n')
    .filter(Boolean);
