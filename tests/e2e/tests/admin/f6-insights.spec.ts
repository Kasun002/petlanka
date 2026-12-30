import { expect, test } from '@playwright/test';
import * as f from './f6-insights.helpers';

test.skip(!process.env['QA_F6'], 'needs the docker compose stack; set QA_F6=1');
test.describe.configure({ mode: 'serial' });

test.beforeAll(async () => {
  test.setTimeout(180_000);
  await f.startScratch();
});
test.afterAll(() => f.stopScratch());

const get = async (
  request: Parameters<typeof f.login>[0],
  path: string,
  session: { accessToken: string },
) => {
  const res = await request.get(`${f.api}/admin/${path}`, f.bearer(session));
  return { status: res.status(), body: await res.json() };
};

test('empty database gives zeros and empty lists', async ({ request }) => {
  const boss = await f.login(request);
  expect((await get(request, 'dashboard', boss)).body).toEqual({
    registeredPets: 0,
    activeLicences: 0,
    pendingApplications: 0,
    revenueThisMonth: { amount: 0, testData: false },
    recentApplications: [],
  });
  const report = (await get(request, 'reports', boss)).body;
  expect(report.summary).toEqual({
    totalApplications: 0,
    approved: 0,
    averageProcessingDays: null,
    revenueYearToDate: { amount: 0, testData: false },
  });
  expect(report.monthly).toHaveLength(6);
  expect(report.byDistrict).toEqual([]);
  expect((await get(request, 'owners', boss)).body).toEqual({
    data: [],
    total: 0,
    page: 1,
    limit: 20,
  });
});

test('figures match a known set, across Colombo month and year boundaries', async ({ request }) => {
  f.seed();
  const boss = await f.login(request);
  const dash = (await get(request, 'dashboard', boss)).body;
  expect(dash).toMatchObject({
    registeredPets: 9,
    activeLicences: 2, // expires today and tomorrow; not yesterday
    pendingApplications: 4,
    revenueThisMonth: { amount: 32 + 64 + 128, testData: true },
  });
  expect(dash.recentApplications.map((a: { id: string }) => a.id)).toEqual([
    'qa8',
    'qa7',
    'qa6',
    'qa5',
    'qa4',
  ]);

  const report = (await get(request, 'reports', boss)).body;
  expect(report.summary).toEqual({
    totalApplications: 8,
    approved: 1,
    averageProcessingDays: 3.5,
    revenueYearToDate: { amount: 254, testData: true },
  });
  expect(report.monthly.map((m: { applications: number }) => m.applications)).toEqual([
    1, 0, 0, 0, 1, 3,
  ]);
  expect(report.monthly.map((m: { approved: number }) => m.approved)).toEqual([1, 0, 0, 0, 0, 0]);
  expect(report.byDistrict).toEqual([
    { district: 'Kandy', count: 4 },
    { district: 'Colombo', count: 3 },
    { district: 'Galle', count: 1 },
  ]);
});

test('owners search, filters, paging and bad input', async ({ request }) => {
  const boss = await f.login(request);
  const ids = async (query: string) =>
    (await get(request, `owners?${query}`, boss)).body.data.map((o: { id: string }) => o.id);

  expect((await get(request, 'owners?limit=50', boss)).body.total).toBe(23); // unverified left out
  for (const term of [
    'main+owner',
    'MAIN.OWNER@',
    '200000000001',
    '%2B94710000001',
    '%20Qa+Main%20',
  ]) {
    expect(await ids(`search=${term}`), term).toEqual(['qo-main']);
  }
  for (const term of ['%25', '_', '%27%3B--', 'unverified'])
    expect(await ids(`search=${term}`), term).toEqual([]);
  expect(await ids('status=INACTIVE')).toEqual(['qo-off']);
  expect(await ids('district=Galle')).toEqual(['qo-off']);
  expect(await ids('district=Galle&status=ACTIVE')).toEqual([]);
  const paged = [
    ...(await ids('limit=10')),
    ...(await ids('limit=10&page=2')),
    ...(await ids('limit=10&page=3')),
  ];
  expect(new Set(paged).size).toBe(23);
  expect(await ids('page=99')).toEqual([]);
  for (const bad of [
    'limit=51',
    'limit=0',
    'page=0',
    'page=1e20',
    'district=Negombo',
    'district=',
    'status=X',
    'foo=1',
    'search=a&search=b',
    `search=${'a'.repeat(101)}`,
    'search=%00',
  ]) {
    expect((await get(request, `owners?${bad}`, boss)).status, bad).toBe(400);
  }
});

test('roles: manager all, reviewer only their own, client and anonymous nothing', async ({
  request,
}) => {
  const boss = await f.login(request);
  const manager = await f.staff(request, 'ADMIN');
  const reviewer = await f.staff(request, 'MODERATOR');
  const assigned = await request.post(`${f.api}/admin/assignments`, {
    ...f.bearer(boss),
    data: {
      assignments: ['qa3', 'qa6'].map((applicationId) => ({
        applicationId,
        assigneeId: reviewer.id,
        previousAssigneeId: null,
      })),
    },
  });
  expect(assigned.status(), await assigned.text()).toBeLessThan(300);

  const m = await f.login(request, manager);
  for (const path of ['dashboard', 'owners', 'reports'])
    expect((await get(request, path, m)).status, path).toBe(200);

  const r = await f.login(request, reviewer);
  const dash = (await get(request, 'dashboard', r)).body;
  expect(dash).toMatchObject({ registeredPets: 9, pendingApplications: 2, revenueThisMonth: null });
  expect(dash.recentApplications.map((a: { id: string }) => a.id)).toEqual(['qa6', 'qa3']);
  expect(JSON.stringify(dash)).not.toMatch(/qa[124578]"|nic|passwordHash|@test\.lk|\+947/);
  expect((await get(request, 'owners', r)).status).toBe(403);
  expect((await get(request, 'reports', r)).status).toBe(403);
  const list = (await get(request, 'applications?limit=1', r)).body;
  expect(list.counts.PENDING).toBe(2); // the nav badge source
  expect((await get(request, 'applications?assignee=unassigned', r)).body.total).toBe(0);

  const client = await f.clientToken(request, 'page.1@test.lk');
  for (const path of ['dashboard', 'owners', 'reports']) {
    expect((await get(request, path, client)).status, path).toBe(403);
    expect((await request.get(`${f.api}/admin/${path}`)).status(), path).toBe(401);
  }
  const owners = JSON.stringify((await get(request, 'owners?limit=50', boss)).body);
  expect(owners).not.toMatch(/password|token|otp|"code"/i);
});
