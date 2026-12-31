import { NotFoundException } from '@nestjs/common';
import { RoleName } from '@petlanka/types';
import type { AuthenticatedUser } from '@petlanka/types';
import { closeOverdue } from '../src/modules/applications/application-expiry';
import { NotificationsService } from '../src/modules/notifications/notifications.service';
import { notifyOwner } from '../src/modules/notifications/notify';
import { PrismaService } from '../src/prisma/prisma.service';

// Needs a migrated database in DATABASE_URL. Creates its own rows and removes only those.
describe('f7 notifications (integration)', () => {
  const prisma = new PrismaService();
  const service = new NotificationsService(prisma);
  const tag = `f7it-${Date.now()}`;
  let ownerId: string;
  let petId: string;
  let applicationId: string;
  let reviewerId: string;

  const owner = (): AuthenticatedUser => ({ id: ownerId, type: 'client' });
  const reviewer = (): AuthenticatedUser => ({
    id: reviewerId,
    type: 'admin',
    role: RoleName.MODERATOR,
  });
  const ofType = async (user: AuthenticatedUser, type: string): Promise<number> =>
    (await service.list(user, { limit: 50 })).data.filter((n) => n.type === type).length;

  beforeAll(async () => {
    await prisma.$connect();
    ownerId = (await prisma.user.create({ data: { email: `${tag}@owner.lk` } })).id;
    reviewerId = (
      await prisma.admin.create({
        data: {
          email: `${tag}@test.lk`,
          passwordHash: 'x',
          firstName: 'F7',
          lastName: 'Test',
          role: 'MODERATOR',
        },
      })
    ).id;
    const soon = new Date(Date.now() + 10 * 86_400_000);
    petId = (
      await prisma.pet.create({
        data: {
          ownerId,
          name: tag,
          species: 'Cat',
          breed: 'x',
          sex: 'Male',
          sterilised: true,
          dob: new Date('2020-01-01'),
          city: 'x',
          district: 'Colombo',
          licenceNumber: tag,
          licenceType: 'ONE_YEAR',
          licenceIssuedAt: new Date('2026-01-01'),
          licenceExpiresAt: soon,
        },
      })
    ).id;
    applicationId = (
      await prisma.application.create({
        data: {
          ownerId,
          petId,
          submissionId: tag,
          status: 'INFO_REQUIRED',
          respondBy: new Date(Date.now() - 1000),
          licenceType: 'ONE_YEAR',
          feeAmount: 1,
          paymentMethod: 'CARD',
          mockPayment: true,
          paidAt: new Date(),
          assigneeId: reviewerId,
        },
      })
    ).id;
  });

  afterAll(async () => {
    // notifications go with their application, pet, user and admin
    await prisma.application.deleteMany({ where: { ownerId } });
    await prisma.pet.deleteMany({ where: { ownerId } });
    await prisma.user.delete({ where: { id: ownerId } });
    await prisma.admin.delete({ where: { id: reviewerId } });
    await prisma.$disconnect();
  });

  it('stores one notice per event, however many requests notice it at once', async () => {
    await Promise.all([closeOverdue(prisma), closeOverdue(prisma), closeOverdue(prisma)]);
    await Promise.all([1, 2, 3].map(() => service.list(owner(), {})));
    expect(await ofType(owner(), 'APPLICATION_CLOSED')).toBe(1);
    expect(await ofType(owner(), 'LICENCE_EXPIRING')).toBe(1);
  });

  it('counts, marks read and keeps read state', async () => {
    const { data, unread } = await service.list(owner(), {});
    expect(unread).toBe(2);
    await service.markRead(owner(), data[0]!.id);
    expect((await service.list(owner(), {})).unread).toBe(1);
    await service.markAllRead(owner());
    expect((await service.list(owner(), {})).unread).toBe(0);
  });

  it('hides an application from a reviewer once it is no longer theirs', async () => {
    await notifyOwner(prisma, applicationId, 'APPLICATION_APPROVED');
    await prisma.notification.create({
      data: {
        adminId: reviewerId,
        type: 'APPLICATION_ASSIGNED',
        applicationId,
        petId,
        dedupeKey: `${tag}:assigned`,
      },
    });
    const [mine] = (await service.list(reviewer(), {})).data;
    expect(mine?.type).toBe('APPLICATION_ASSIGNED');
    await expect(service.markRead(owner(), mine!.id)).rejects.toThrow(NotFoundException);
    await prisma.application.update({
      where: { id: applicationId },
      data: { assigneeId: null },
    });
    expect((await service.list(reviewer(), {})).unread).toBe(0);
    await expect(service.markRead(reviewer(), mine!.id)).rejects.toThrow(NotFoundException);
  });
});
