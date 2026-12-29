import {
  APPLICATION_STATUSES,
  type AdminApplication,
  type AdminApplicationList,
} from '@petlanka/types';

const at = '2026-09-18T05:12:00.000Z';

const sample = (seq: number, petName: string, fullName: string): AdminApplication => ({
  id: `app-${seq}`, number: `PL-APP-2026-0000${seq}`, status: 'PENDING',
  pet: {
    id: `pet-${seq}`, name: petName, species: 'Dog', breed: 'Labrador', colour: 'Golden', sex: 'Male',
    sterilised: false, dob: '2024-03-04', microchip: `LK90011928447${seq}`, city: 'Colombo 05',
    district: 'Colombo', status: 'PENDING', licenceNumber: null, licenceType: null,
    licenceIssuedAt: null, licenceExpiresAt: null,
  },
  applicant: {
    id: `client-${seq}`, fullName, nic: '198834567123', phone: '+94714567890', email: null,
    streetAddress: '22/4 Park Road', city: 'Colombo 05', district: 'Colombo', province: 'Western',
  },
  licenceType: 'ONE_YEAR', fee: 2500, paymentMethod: 'CARD', mockPayment: true,
  paidAt: at, submittedAt: at, updatedAt: at,
  documents: [{ id: 'd1', kind: 'VACCINATION', mimeType: 'application/pdf', size: 1024, infoRequestId: null }],
  decidedAt: null, rejectionReason: null, infoRequests: [], decidedBy: null, assignee: null, reviewNotes: null,
});

export const applications = [sample(2, 'Milo', 'M. Fernando'), sample(1, 'Coco', 'S. Jayawardena')];

export const applicationList: AdminApplicationList = {
  data: applications.map((a) => ({
    id: a.id, number: a.number, status: a.status, applicantName: a.applicant.fullName,
    pet: { id: a.pet.id, name: a.pet.name, species: a.pet.species },
    district: a.pet.district, licenceType: a.licenceType, submittedAt: a.submittedAt,
    assignee: a.assignee,
  })),
  total: 2, page: 1, limit: 10,
  counts: {
    ...(Object.fromEntries(APPLICATION_STATUSES.map((s) => [s, 0])) as AdminApplicationList['counts']),
    PENDING: 2,
  },
};
