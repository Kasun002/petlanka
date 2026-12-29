import { test, expect } from '@playwright/test';
import { adminLogin, bearer, sql, type Tokens } from './f2-pets.helpers';
import * as h from './f3-apply.helpers';

test.skip(!process.env['QA_F3'], 'needs the docker compose stack; set QA_F3=1');

let a: Tokens;
let b: Tokens;
test.beforeAll(async ({ request }) => {
  a = await h.newClient(request);
  b = await h.newClient(request);
});
const create = async (request: Parameters<typeof h.submit>[0], t: Tokens, over = {}) => {
  const res = await h.submit(request, t, { ...h.fields(over), vaccination: h.vaccination() });
  expect(res.status(), await res.text()).toBe(201);
  return res.json();
};

test('ownership and roles', async ({ request }) => {
  const mine = await create(request, a);
  const theirs = await create(request, b);
  const doc = `/client/applications/${mine.id}/documents/${mine.documents[0].id}`;
  const paths = ['/client/applications', `/client/applications/${mine.id}`, doc];
  const admin = await adminLogin(request);
  for (const path of paths) {
    const url = `${h.api}${path}`;
    expect((await request.get(url)).status(), path).toBe(401);
    expect(
      (await request.get(url, bearer({ accessToken: 'junk', refreshToken: '' }))).status(),
    ).toBe(401);
    expect((await request.get(url, bearer(admin))).status(), `admin ${path}`).toBe(403);
    expect((await request.get(url, bearer({ ...a, accessToken: a.refreshToken }))).status()).toBe(
      401,
    );
  }
  for (const path of [
    `/client/applications/${mine.id}`,
    doc,
    `/client/applications/${theirs.id}/documents/${mine.documents[0].id}`,
    `/client/pets/${mine.pet.id}`,
    '/client/applications/nope',
  ])
    expect((await request.get(`${h.api}${path}`, bearer(b))).status(), `b ${path}`).toBe(404);
  const history = await (
    await request.get(`${h.api}/client/applications?petId=${mine.pet.id}`, bearer(b))
  ).json();
  expect(history).toMatchObject({ data: [], total: 0 });
  const list = await (await request.get(`${h.api}/client/applications`, bearer(b))).json();
  expect(list.data.map((x: { id: string }) => x.id)).toEqual([theirs.id]);
  expect(JSON.stringify(list)).not.toMatch(/storedName|ownerId|submissionId/);
  expect(
    (await h.submit(request, undefined, { ...h.fields(), vaccination: h.vaccination() })).status(),
  ).toBe(401);
  expect(
    (await h.submit(request, admin, { ...h.fields(), vaccination: h.vaccination() })).status(),
  ).toBe(403);
});

test('fee is computed by the server and cannot be tampered with', async ({ request }) => {
  const table = [
    ['ONE_YEAR', 'true', 1500],
    ['ONE_YEAR', 'false', 2500],
    ['THREE_YEAR', 'true', 4050],
    ['THREE_YEAR', 'false', 6750],
  ] as const;
  for (const [licenceType, sterilised, fee] of table) {
    const app = await create(request, a, { licenceType, sterilised });
    expect(app).toMatchObject({ fee, status: 'PENDING', mockPayment: true });
  }
  const extras = {
    fee: '1',
    feeAmount: '1',
    mockPayment: 'false',
    paidAt: '2000-01-01',
    status: 'APPROVED',
    ownerId: 'x',
    petId: 'seed-pet-00001',
    licenceNumber: 'PL-X',
    expiresAt: '2099-01-01',
    'fee[amount]': '1',
  };
  for (const [key, value] of Object.entries(extras)) {
    const res = await h.submit(request, a, {
      ...h.fields({ [key]: value }),
      vaccination: h.vaccination(),
    });
    expect.soft(res.status(), key).toBe(400);
  }
});

test('invalid text fields give 400, never 500', async ({ request }) => {
  const bad: Record<string, string>[] = [
    { name: '   ' },
    { name: 'x'.repeat(51) },
    { breed: '' },
    { colour: 'x'.repeat(41) },
    { species: 'Dragon' },
    { sex: 'X' },
    { sterilised: 'yes' },
    { dob: '2099-01-01' },
    { dob: '2026-02-30' },
    { dob: '04/03/2024' },
    { microchip: 'short' },
    { microchip: "x' OR 1=1--" },
    { licenceType: '__proto__' },
    { paymentMethod: 'CASH' },
    { submissionId: '../x' },
    { city: 'Colombo 1' },
    { district: 'Colombo' },
    { city: 'Colombo 1', district: 'Kandy' },
    { name: 'x'.repeat(2000) },
    { 'name[a]': 'b' },
  ];
  for (const over of bad) {
    const res = await h.submit(request, a, { ...h.fields(over), vaccination: h.vaccination() });
    console.log(JSON.stringify(over).slice(0, 60), res.status(), (await res.text()).slice(0, 110));
    expect.soft(res.status(), JSON.stringify(over).slice(0, 60)).toBeGreaterThanOrEqual(400);
    expect.soft(res.status()).toBeLessThan(500);
  }
  const json = await request.post(`${h.api}/client/applications`, {
    ...bearer(a),
    data: h.fields(),
  });
  expect(json.status()).toBe(400);
  for (const q of [
    'limit=1000',
    'page=0',
    'page=1e30',
    'page=999999999999',
    'petId[]=a&petId[]=b',
    'ownerId=x',
  ]) {
    const res = await request.get(`${h.api}/client/applications?${q}`, bearer(a));
    console.log('query', q, res.status());
    expect.soft(res.status(), q).toBeLessThan(500);
  }
});

test('double submit makes one application; a microchip is registered once', async ({ request }) => {
  const same = h.fields();
  const before = h.stored().length;
  const all = await Promise.all(
    Array.from({ length: 10 }, () =>
      h.submit(request, a, { ...same, vaccination: h.vaccination() }),
    ),
  );
  const bodies = await Promise.all(all.map((r) => r.json()));
  console.log('same id statuses', all.map((r) => r.status()).join());
  expect(all.every((r) => r.status() === 201)).toBeTruthy();
  expect(new Set(bodies.map((x) => x.id)).size).toBe(1);
  expect(sql(`select count(*) from "Pet" where microchip='${same['microchip']}';`).trim()).toBe(
    '1',
  );
  expect(h.stored().length).toBe(before + 1);

  const microchip = h.chip();
  const race = await Promise.all(
    [a, b, a, b, a, b].map((t) =>
      h.submit(request, t, { ...h.fields({ microchip }), vaccination: h.vaccination() }),
    ),
  );
  console.log('same chip statuses', race.map((r) => r.status()).join());
  expect(race.map((r) => r.status()).sort()).toEqual([201, 409, 409, 409, 409, 409]);
  expect(h.stored().length).toBe(before + 2);
  for (const value of [microchip.toLowerCase(), ` ${microchip} `, 'lk9000000000001']) {
    const res = await h.submit(request, b, {
      ...h.fields({ microchip: value }),
      vaccination: h.vaccination(),
    });
    expect(res.status(), value).toBe(409);
    expect((await res.json()).message).toBe('This microchip number is already registered');
  }
  // another client reusing a submission id gets their own application, not the first one
  const other = await h.submit(request, b, {
    ...h.fields({ submissionId: same['submissionId']! }),
    vaccination: h.vaccination(),
  });
  expect(other.status()).toBe(201);
  expect((await other.json()).id).not.toBe(bodies[0].id);
});

test('an incomplete profile cannot apply', async ({ request }) => {
  const t = await h.newClient(request, false);
  const res = await h.submit(request, t, { ...h.fields(), vaccination: h.vaccination() });
  expect(res.status()).toBe(400);
  expect((await res.json()).message).toBe('Complete your profile before applying');
});
