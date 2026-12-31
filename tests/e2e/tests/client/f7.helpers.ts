import { expect, type APIRequestContext } from '@playwright/test';
import type {
  AppNotification,
  NotificationList,
} from '../../../../packages/types/src/notification';
import type { AppSettings } from '../../../../packages/types/src/settings';
import { bearer, root, sql, type Tokens } from './f2-pets.helpers';
import { api } from './f3-apply.helpers';

export const out = `${root}/qa-artifacts/f7-notifications-settings`;

export const notes = async (
  request: APIRequestContext,
  side: 'client' | 'admin',
  t: Tokens,
  query = 'limit=50',
) => {
  const res = await request.get(`${api}/${side}/notifications?${query}`, bearer(t));
  expect(res.status(), await res.text()).toBe(200);
  return (await res.json()) as NotificationList;
};

/** The types of the caller's notices about one application (or pet), newest first. */
export const about = async (
  request: APIRequestContext,
  side: 'client' | 'admin',
  t: Tokens,
  id: string,
) =>
  (await notes(request, side, t)).data
    .filter((n: AppNotification) => n.application?.id === id || (!n.application && n.pet.id === id))
    .map((n) => n.type);

export const getSettings = async (request: APIRequestContext, t: Tokens) =>
  (await (await request.get(`${api}/admin/settings`, bearer(t))).json()) as AppSettings;

export const putSettings = (request: APIRequestContext, t: Tokens | undefined, data: unknown) =>
  request.put(`${api}/admin/settings`, { data: data as object, ...(t ? bearer(t) : {}) });

/**
 * Settings are one row that does not exist until first saved. Call at the start of a spec that
 * saves; the returned function puts back exactly what was there.
 */
export const keepSettings = () => {
  const before = sql('select row_to_json(s) from "Setting" s').trim();
  return () => {
    sql('delete from "Setting"');
    if (before)
      sql(
        `insert into "Setting" select * from json_populate_record(null::"Setting", '${before.replace(/'/g, "''")}')`,
      );
  };
};
