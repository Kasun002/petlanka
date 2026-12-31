import { ConflictException, ForbiddenException } from '@nestjs/common';
import { RoleName } from '@petlanka/types';
import { AdminUsersService } from '../src/modules/admin-users/admin-users.service';
import { AssignmentService } from '../src/modules/applications/assignment.service';
import { PrismaService } from '../src/prisma/prisma.service';

// Needs a migrated database in DATABASE_URL. Creates its own rows and removes only those.
describe('f5 concurrency (integration)', () => {
  const prisma = new PrismaService();
  const users = new AdminUsersService(prisma);
  const assignments = new AssignmentService(prisma);
  const tag = `f5it-${Date.now()}`;
  let n = 0;

  const admin = (role: RoleName): Promise<{ id: string }> =>
    prisma.admin.create({
      data: {
        email: `${tag}-${n++}@test.lk`,
        passwordHash: 'x',
        firstName: 'F5',
        lastName: 'Test',
        role,
      },
    });

  let ownerId: string;
  const application = async (): Promise<string> => {
    const pet = await prisma.pet.create({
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
      },
    });
    const row = await prisma.application.create({
      data: {
        ownerId,
        petId: pet.id,
        submissionId: `${tag}-${n++}`,
        licenceType: 'ONE_YEAR',
        feeAmount: 1,
        paymentMethod: 'CARD',
        mockPayment: true,
        paidAt: new Date(),
      },
    });
    return row.id;
  };

  const results = async (calls: Promise<unknown>[]): Promise<unknown[]> =>
    (await Promise.allSettled(calls)).map((r) => (r.status === 'fulfilled' ? 'ok' : r.reason));

  beforeAll(async () => {
    await prisma.$connect();
    ownerId = (await prisma.user.create({ data: { email: `${tag}@owner.lk` } })).id;
  });

  afterAll(async () => {
    await prisma.application.deleteMany({ where: { ownerId } });
    await prisma.pet.deleteMany({ where: { ownerId } });
    await prisma.user.delete({ where: { id: ownerId } });
    await prisma.admin.deleteMany({ where: { email: { startsWith: tag } } });
    await prisma.$disconnect();
  });

  it.each(['demote', 'deactivate'])(
    'two Super Admins who %s each other at once: exactly one succeeds',
    async (action) => {
      for (let round = 0; round < 5; round++) {
        const [a, b] = [await admin(RoleName.SUPER_ADMIN), await admin(RoleName.SUPER_ADMIN)];
        const act = (actor: string, target: string): Promise<unknown> =>
          action === 'demote'
            ? users.update(actor, target, { role: RoleName.ADMIN })
            : users.setActive(actor, target, false);
        const out = await results([act(a.id, b.id), act(b.id, a.id)]);
        expect(out.filter((r) => r === 'ok')).toHaveLength(1);
        expect(out.find((r) => r !== 'ok')).toBeInstanceOf(ForbiddenException);
        const left = await prisma.admin.count({
          where: { id: { in: [a.id, b.id] }, role: 'SUPER_ADMIN', isActive: true },
        });
        expect(left).toBe(1);
      }
    },
  );

  it('two assigners at once: one wins, the other gets 409', async () => {
    const [a, b] = [await admin(RoleName.MODERATOR), await admin(RoleName.MODERATOR)];
    for (let round = 0; round < 5; round++) {
      const id = await application();
      const to = (assigneeId: string): Promise<unknown> =>
        assignments.assign(
          { assignments: [{ applicationId: id, assigneeId, previousAssigneeId: null }] },
          a.id,
        );
      const out = await results([to(a.id), to(b.id)]);
      expect(out.filter((r) => r === 'ok')).toHaveLength(1);
      expect(out.find((r) => r !== 'ok')).toBeInstanceOf(ConflictException);
    }
  });

  it('assigning while the assignee is deactivated never leaves them with the work', async () => {
    const boss = await admin(RoleName.SUPER_ADMIN);
    const reviewer = await admin(RoleName.MODERATOR);
    const id = await application();
    const pause = (): Promise<void> => new Promise((done) => setTimeout(done, 200));
    const calls: Promise<unknown>[] = [];
    // holding the application row stops the assignment between its eligibility check and its write
    await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT 1 FROM "Application" WHERE "id" = ${id} FOR UPDATE`;
      calls.push(
        assignments.assign(
          { assignments: [{ applicationId: id, assigneeId: reviewer.id, previousAssigneeId: null }] },
          boss.id,
        ),
      );
      await pause();
      calls.push(users.setActive(boss.id, reviewer.id, false));
      await pause();
    });
    expect(await results(calls)).toEqual(['ok', 'ok']);
    const row = await prisma.application.findUniqueOrThrow({ where: { id } });
    expect(row.assigneeId).toBeNull();
  });
});
