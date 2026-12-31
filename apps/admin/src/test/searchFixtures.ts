import type { AdminOwner, AdminPet, PaginatedResponse } from '@petlanka/types';

export const petList: PaginatedResponse<AdminPet> = {
  data: [{
    id: 'pet-9', name: 'Rex', species: 'Dog', breed: 'Boxer', colour: 'Brown', sex: 'Male',
    sterilised: true, dob: '2023-01-01', microchip: 'LK900119284479', city: 'Kandy',
    district: 'Kandy', status: 'ACTIVE', licenceNumber: null, licenceType: null,
    licenceIssuedAt: null, licenceExpiresAt: null,
    owner: { id: 'client-9', fullName: 'K. Silva' }, registeredAt: '2026-09-18T05:12:00.000Z',
  }],
  total: 1, page: 1, limit: 5,
};

export const owners: PaginatedResponse<AdminOwner> = {
  data: [{
    id: 'client-1', fullName: 'Nimal Perera', nic: null, phone: null, email: 'nimal@example.com',
    district: 'Galle', petCount: 1, isActive: true, registeredAt: '2026-09-18T05:12:00.000Z',
  }],
  total: 1, page: 1, limit: 5,
};
