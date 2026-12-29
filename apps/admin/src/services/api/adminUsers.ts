import type {
  AdminAccount,
  AdminAccountQuery,
  CreateAdminAccountBody,
  CreatedAdminAccount,
  PaginatedResponse,
  UpdateAdminAccountBody,
} from '@petlanka/types';
import api from './client';

const BASE = '/v1/admin/users';
const path = (id: string, rest = '') => `${BASE}/${encodeURIComponent(id)}${rest}`;

export const getAccounts = (params: AdminAccountQuery) =>
  api.get<PaginatedResponse<AdminAccount>>(BASE, { params }).then((r) => r.data);

export const createAccount = (body: CreateAdminAccountBody) =>
  api.post<CreatedAdminAccount>(BASE, body).then((r) => r.data);

export const updateAccount = (id: string, body: UpdateAdminAccountBody) =>
  api.patch<AdminAccount>(path(id), body).then((r) => r.data);

export const setAccountActive = (id: string, active: boolean) =>
  api.post<AdminAccount>(path(id, active ? '/reactivate' : '/deactivate')).then((r) => r.data);
