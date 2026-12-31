import { expect, test } from '@playwright/test';
import { adminLogin, bearer, sql } from './f2-pets.helpers';
import * as h from './f3-apply.helpers';
import { about, getSettings, keepSettings, notes, putSettings } from './f7.helpers';
import { cleanUp, ownSubmitBudget, staff } from '../admin/f5-assign.helpers';

test.skip(!process.env['QA_F7'], 'needs the docker compose stack; set QA_F7=1');
test.describe.configure({ mode: 'serial', timeout: 120_000 });
ownSubmitBudget();
let restore: () => void;
test.beforeAll(() => {
  restore = keepSettings();
});
test.afterAll(async ({ request }) => {
  restore?.();
  await cleanUp(request);
});

test('permissions and validation', async ({ request }) => {
  const boss = await adminLogin(request);
  const manager = await staff(request, 'ADMIN');
  const rev = await staff(request, 'MODERATOR');
  const owner = await h.newClient(request);
  const good = await getSettings(request, boss);

  for (const who of [manager, rev]) {
    expect((await request.get(`${h.api}/admin/settings`, bearer(who))).status()).toBe(200);
    expect((await putSettings(request, who, good)).status()).toBe(403);
  }
  expect((await putSettings(request, owner, good)).status()).toBe(403);
  expect((await putSettings(request, undefined, good)).status()).toBe(401);
  expect((await request.get(`${h.api}/client/settings`)).status()).toBe(401);
  expect((await request.get(`${h.api}/client/settings`, bearer(boss))).status()).toBe(403);
  const seen = await (await request.get(`${h.api}/client/settings`, bearer(owner))).json();
  expect(seen).toEqual(good);

  const pair = good.fees.ONE_YEAR;
  const fee = (value: unknown) => ({
    fees: { ...good.fees, ONE_YEAR: { ...pair, sterilised: value } },
  });
  const bad: [string, object][] = [
    ['fee 0', fee(0)],
    ['fee -1', fee(-1)],
    ['fee 1.5', fee(1.5)],
    ['fee 1000001', fee(1_000_001)],
    ['fee string', fee('100')],
    ['fee null', fee(null)],
    ['fees missing', { fees: undefined }],
    ['fees partial', { fees: { ONE_YEAR: pair } }],
    ['fees array', { fees: [] }],
    ['name blank', { organisationName: '   ' }],
    ['name 101', { organisationName: 'a'.repeat(101) }],
    ['email', { supportEmail: 'nope' }],
    ['phone letters', { supportPhone: 'call me now' }],
    ['phone short', { supportPhone: '123' }],
    ['hours 101', { officeHours: 'a'.repeat(101) }],
    ['districts empty', { districts: [] }],
    ['district unknown', { districts: ['Atlantis'] }],
    ['districts twice', { districts: ['Kandy', 'Kandy'] }],
    ['districts string', { districts: 'Kandy' }],
  ];
  for (const [name, change] of bad)
    expect((await putSettings(request, boss, { ...good, ...change })).status(), name).toBe(400);
  expect((await putSettings(request, boss, {})).status()).toBe(400);
  expect(await getSettings(request, boss)).toEqual(good);
  expect(sql('select count(*) from "Setting"').trim()).toBe('0');
});

test('a fee change applies to new applications only; stale fee is 409', async ({ request }) => {
  const boss = await adminLogin(request);
  const owner = await h.newClient(request);
  const good = await getSettings(request, boss);
  const apply = (expected?: number, over: Record<string, string> = {}) =>
    h.submit(request, owner, {
      ...h.fields({ ...over, ...(expected && { expectedFee: String(expected) }) }),
      vaccination: h.vaccination(),
    });
  const first = await (await apply(1500)).json();
  expect(first.fee).toBe(1500);

  const changed = {
    ...good,
    organisationName: '  Qa Council  ',
    fees: { ...good.fees, ONE_YEAR: { sterilised: 1750, unsterilised: 2750 } },
  };
  const saved = await putSettings(request, boss, changed);
  expect(saved.status()).toBe(200);
  expect((await saved.json()).organisationName).toBe('Qa Council');

  const before = (await notes(request, 'client', owner)).total;
  const files = h.stored().length;
  const stale = await apply(1500);
  expect(stale.status(), await stale.text()).toBe(409);
  expect((await notes(request, 'client', owner)).total).toBe(before);
  expect(h.stored().length).toBe(files);
  const second = await (await apply(1750)).json();
  expect(second.fee).toBe(1750);
  expect((await (await apply()).json()).fee).toBe(1750);
  expect(await about(request, 'client', owner, second.id)).toEqual(['APPLICATION_SUBMITTED']);
  const old = await (
    await request.get(`${h.api}/client/applications/${first.id}`, bearer(owner))
  ).json();
  expect(old.fee).toBe(1500);

  // the owner lives in Colombo
  const closed = { ...changed, districts: good.districts.filter((d) => d !== 'Colombo') };
  expect((await putSettings(request, boss, closed)).status()).toBe(200);
  const refused = await apply(1750);
  expect(refused.status()).toBe(400);
  expect((await refused.json()).message).toContain('not open for this district');
});
