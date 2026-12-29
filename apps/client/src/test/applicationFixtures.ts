import type { LicenceApplication } from '@petlanka/types';

const at = '2026-09-18T05:12:00.000Z';

export const infoRequired: LicenceApplication = {
  id: 'app-1', number: 'PL-APP-2026-00001', status: 'INFO_REQUIRED',
  pet: { id: 'pet-1', name: 'Milo', species: 'Dog' },
  licenceType: 'ONE_YEAR', fee: 2500, paymentMethod: 'CARD', mockPayment: true,
  paidAt: at, submittedAt: at, updatedAt: at,
  documents: [{ id: 'd1', kind: 'VACCINATION', mimeType: 'application/pdf', size: 1024, infoRequestId: null }],
  decidedAt: null, rejectionReason: null,
  infoRequests: [{
    id: 'r1', message: 'Please provide the items listed.',
    documents: ['MICROCHIP_CERTIFICATE', 'STERILISATION_PROOF'],
    questions: ['Was the pet imported or locally born?', 'Confirm the exact address where the pet will be kept'],
    answers: [], requestedAt: at, respondBy: '2099-01-01T00:00:00.000Z', respondedAt: null,
  }],
};
