import { ASSIGN_ROLES } from '@petlanka/types';
import type { AuthenticatedUser } from '@petlanka/types';
import { PrismaService } from '../../prisma/prisma.service';
import { statusWhere } from '../pets/pet-status';
import { deliver, row } from './notify';

/**
 * Stores a notice for each licence expiring within 30 days, for this caller: their own pets, or
 * all pets for an admin who assigns.
 * ponytail: runs on every list and takes the 100 soonest; move to a daily job if that is too slow
 * or the notice must exist before anyone looks.
 */
export async function syncExpiring(
  prisma: PrismaService,
  { id, type, role }: AuthenticatedUser,
): Promise<void> {
  const isClient = type === 'client';
  if (!isClient && !(role && ASSIGN_ROLES.includes(role))) return;
  await deliver(prisma, async () => {
    const pets = await prisma.pet.findMany({
      where: { ...statusWhere('EXPIRES'), ...(isClient && { ownerId: id }) },
      select: { id: true, licenceExpiresAt: true },
      orderBy: [{ licenceExpiresAt: 'asc' }, { id: 'asc' }],
      take: 100,
    });
    return pets.map((pet) =>
      row(
        isClient ? { userId: id } : { adminId: id },
        { type: 'LICENCE_EXPIRING', petId: pet.id },
        pet.licenceExpiresAt?.toISOString().slice(0, 10),
      ),
    );
  });
}
