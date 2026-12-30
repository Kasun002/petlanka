import type { AdminDashboard, AdminOwner, AdminOwnerQuery, AdminReport, PaginatedResponse } from '@petlanka/types';
import { getDashboard, getOwners, getReport } from '../services/api/insights';
import { useLoad, type Load } from './useLoad';

const loadOwners = (key: string) => getOwners(JSON.parse(key) as AdminOwnerQuery);

export const useDashboard = (): Load<AdminDashboard> => useLoad('dashboard', getDashboard);

export const useOwners = (query: AdminOwnerQuery): Load<PaginatedResponse<AdminOwner>> =>
  useLoad(JSON.stringify(query), loadOwners);

export const useReport = (): Load<AdminReport> => useLoad('report', getReport);
