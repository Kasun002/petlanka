import { ConflictException } from '@nestjs/common';
import type { Prisma } from '../../../generated/prisma/client';

export const MICROCHIP_TAKEN = 'This microchip number is already registered';

/**
 * Lets an owner apply again for a pet whose earlier applications were all rejected or closed.
 * Anything else holding the microchip is a 409. Must run in the transaction that creates the
 * application: the update locks the pet row, so a concurrent submit waits here and then sees the
 * first one's application.
 */
export async function reclaimPet(
  tx: Prisma.TransactionClient,
  id: string,
  ownerId: string,
  details: Prisma.PetUpdateManyMutationInput,
): Promise<void> {
  const { count } = await tx.pet.updateMany({
    where: { id, ownerId, licenceNumber: null },
    data: details,
  });
  const earlier = count
    ? await tx.application.findMany({ where: { petId: id }, select: { status: true } })
    : [];
  const ended = earlier.every(({ status }) => status === 'REJECTED' || status === 'CLOSED');
  if (!earlier.length || !ended) throw new ConflictException(MICROCHIP_TAKEN);
}
