import type { AdminApplication, Assignee } from '@petlanka/types';
import type { Prisma } from '../../../generated/prisma/client';
import { PET_SELECT, toPet } from '../pets/pet.mapper';
import { APPLICATION_SELECT, toApplication } from './application.mapper';

export const ADMIN_APPLICATION_SELECT = {
  ...APPLICATION_SELECT,
  pet: { select: PET_SELECT },
  owner: {
    select: {
      id: true,
      fullName: true,
      nic: true,
      phone: true,
      email: true,
      streetAddress: true,
      city: true,
      district: true,
      province: true,
    },
  },
  decidedBy: { select: { id: true, firstName: true, lastName: true } },
  reviewNotes: true,
  assignee: { select: { id: true, firstName: true, lastName: true } },
} satisfies Prisma.ApplicationSelect;

type AdminRow = Prisma.ApplicationGetPayload<{ select: typeof ADMIN_APPLICATION_SELECT }>;

export function toAssignee(
  admin: { id: string; firstName: string; lastName: string } | null,
): Assignee | null {
  return admin && { id: admin.id, name: `${admin.firstName} ${admin.lastName}` };
}

export function toAdminApplication(row: AdminRow): AdminApplication {
  const { owner, decidedBy, assignee, reviewNotes, pet, ...rest } = row;
  return {
    ...toApplication({ ...rest, pet }),
    pet: toPet(pet),
    applicant: owner,
    decidedBy: toAssignee(decidedBy),
    assignee: toAssignee(assignee),
    reviewNotes,
  };
}
