import type { AdminDashboard, AdminOwner, AdminOwnerQuery, AdminReport, PaginatedResponse } from '@petlanka/types';
import api from './client';

export const getDashboard = () => api.get<AdminDashboard>('/v1/admin/dashboard').then((r) => r.data);

export const getOwners = (params: AdminOwnerQuery) =>
  api.get<PaginatedResponse<AdminOwner>>('/v1/admin/owners', { params }).then((r) => r.data);

export const getReport = () => api.get<AdminReport>('/v1/admin/reports').then((r) => r.data);
