import { execSync } from 'node:child_process';
import { expect, test, type APIRequestContext } from '@playwright/test';
import { adminLogin, api, bearer, root, sql, type Tokens } from '../client/f2-pets.helpers';
import * as h from '../client/f3-apply.helpers';
import * as r from '../client/f4-review.helpers';

export { adminLogin, api, bearer, h, r, root, sql, type Tokens };
export const out = `${root}/qa-artifacts/f5-assign-users`;
export const users = `${api}/admin/users`;
export const assignments = `${api}/admin/assignments`;
export const run = Date.now().toString(36);
export type Role = 'SUPER_ADMIN' | 'ADMIN' | 'MODERATOR';

export interface Staff extends Tokens {
  id: string;
  email: string;
  password: string;
}

const made: string[] = [];
let n = 0;

export const seed = (request: APIRequestContext) => adminLogin(request);

export const login = async (request: APIRequestContext, email: string, password: string) =>
  request.post(`${api}/admin/auth/login`, { data: { email, password } });

/** A made-up account of this run, signed in. */
export const staff = async (
  request: APIRequestContext,
  role: Role,
  name = 'Qa',
): Promise<Staff> => {
  const boss = await seed(request);
  const email = `f5qa.${run}.${++n}@test.lk`;
  const res = await request.post(users, {
    ...bearer(boss),
    data: { email, firstName: name, lastName: `${role.slice(0, 3)} ${run}${n}`, role },
  });
  expect(res.status(), await res.text()).toBe(201);
  const { user, initialPassword } = await res.json();
  made.push(user.id);
  const tokens = await (await login(request, email, initialPassword)).json();
  return { ...tokens, id: user.id, email, password: initialPassword };
};

/** Leaves no active account of this run behind. */
export const cleanUp = async (request: APIRequestContext) => {
  const boss = await seed(request);
  for (const id of made.splice(0)) await request.post(`${users}/${id}/deactivate`, bearer(boss));
};

export const assign = (
  request: APIRequestContext,
  t: Tokens,
  items: [app: string, to: string, previous: string | null][],
) =>
  request.post(assignments, {
    ...bearer(t),
    data: {
      assignments: items.map(([applicationId, assigneeId, previousAssigneeId]) => ({
        applicationId,
        assigneeId,
        previousAssigneeId,
      })),
    },
  });

let freshBudget = false;
/**
 * The local stack allows 200 submissions per 15 minutes per IP, which the F1 to F4 specs nearly use
 * up. The count is held in memory, so a restart (data kept) gives these specs their own budget.
 */
const resetSubmitLimit = () => {
  if (freshBudget) return;
  execSync('docker compose restart backend && docker compose up -d --no-deps --wait backend', {
    cwd: root,
    stdio: 'ignore',
  });
  freshBudget = true;
};

/** Call once in a spec that submits applications. A hook, as the restart outlasts a test timeout. */
export const ownSubmitBudget = () =>
  test.beforeAll(() => {
    test.setTimeout(180_000);
    resetSubmitLimit();
  });

/** `count` new applications of one made-up client. */
export const applications = async (request: APIRequestContext, count: number) => {
  const owner = await h.newClient(request);
  const list: Awaited<ReturnType<typeof r.apply>>[] = [];
  for (let i = 0; i < count; i += 1) {
    list.push(await r.apply(request, owner, { name: `Qa Pet ${run} ${i}` }));
  }
  return { owner, list };
};

export const assigneeOf = (id: string) =>
  sql(`select coalesce("assigneeId", '') from "Application" where id = '${id}'`).trim();
