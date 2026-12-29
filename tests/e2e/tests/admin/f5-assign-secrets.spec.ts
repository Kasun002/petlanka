import { test, expect } from '@playwright/test';
import { execSync } from 'node:child_process';
import * as f from './f5-assign.helpers';

test.skip(!process.env['QA_F5'], 'needs the docker compose stack; set QA_F5=1');
f.ownSubmitBudget();
test.afterAll(async ({ request }) => f.cleanUp(request));

const app = (id = '', rest = '') => `${f.api}/admin/applications${id && `/${id}`}${rest}`;

test('workload counts, and no secrets in responses or logs', async ({ request }) => {
  const since = new Date().toISOString();
  const sa = await f.seed(request);
  const who = await f.staff(request, 'MODERATOR');
  const created = await request.post(f.users, {
    ...f.bearer(sa),
    data: { email: `f5qa.${f.run}.secret@test.lk`, firstName: 'Q', lastName: 'S', role: 'ADMIN' },
  });
  expect(created.headers()['cache-control']).toContain('no-store');
  const { user, initialPassword } = await created.json();
  await f.login(request, user.email, initialPassword);
  const { list } = await f.applications(request, 1);
  await f.assign(request, sa, [[list[0]!.id, who.id, null]]);
  const bodies: string[] = [JSON.stringify(user)];
  for (const url of [
    `${f.users}?limit=50`,
    `${f.assignments}/reviewers`,
    app('', '?limit=50'),
    app(list[0]!.id),
  ]) {
    bodies.push(await (await request.get(url, f.bearer(sa))).text());
  }
  for (const res of [
    await request.patch(`${f.users}/${user.id}`, { ...f.bearer(sa), data: { district: 'Galle' } }),
    await request.post(`${f.users}/${user.id}/deactivate`, f.bearer(sa)),
    await request.post(`${f.users}/${user.id}/reactivate`, f.bearer(sa)),
    await f.login(request, who.email, who.password),
    await request.post(`${f.users}/${user.id}/deactivate`, f.bearer(sa)),
  ]) {
    bodies.push(await res.text());
  }
  for (const body of bodies) {
    expect(body).not.toMatch(/passwordHash|tokenVersion|\$2[aby]\$/);
    expect(body).not.toContain(initialPassword);
  }
  const reviewers = await (await request.get(`${f.assignments}/reviewers`, f.bearer(sa))).json();
  for (const r of reviewers as { id: string; activeCount: number }[]) {
    const real = f.sql(`select count(*) from "Application" where "assigneeId" = '${r.id}'
      and status in ('PENDING','INFO_REQUIRED')`);
    expect(r.activeCount, r.id).toBe(Number(real));
  }
  const logs = execSync(`docker compose logs backend --since ${since}`, { cwd: f.root }).toString();
  for (const secret of [initialPassword, who.password, 'passwordHash', '$2a$', '$2b$']) {
    expect(logs.includes(secret), 'secret in backend logs').toBe(false);
  }
});
