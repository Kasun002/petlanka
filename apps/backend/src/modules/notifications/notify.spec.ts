import { Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { prismaMock } from '../../test/prisma-mock';
import { notifyAssigned, notifyOwner, notifySubmitted, notifyUnassigned } from './notify';

const prisma = prismaMock as unknown as PrismaService;
const application = { id: 'app-1', ownerId: 'user-1', petId: 'pet-1' };

interface Row {
  userId?: string;
  adminId?: string;
  type: string;
  dedupeKey: string;
}
const written = (): Row[] =>
  prismaMock.notification.createMany.mock.calls.flatMap((call) => call[0].data as Row[]);

describe('notification events', () => {
  beforeEach(() => {
    jest.resetAllMocks();
    prismaMock.application.findMany.mockResolvedValue([application]);
    prismaMock.admin.findMany.mockResolvedValue([{ id: 'boss' }, { id: 'manager' }]);
  });

  it('tells the owner and the active assigners, never reviewers, about a new application', async () => {
    await notifySubmitted(prisma, 'app-1');
    expect(prismaMock.admin.findMany.mock.calls[0][0].where).toEqual({
      isActive: true,
      role: { in: ['SUPER_ADMIN', 'ADMIN'] },
    });
    expect(written().map((r) => r.userId ?? r.adminId)).toEqual(['user-1', 'boss', 'manager']);
    expect(written()[0]).toMatchObject({
      type: 'APPLICATION_SUBMITTED',
      applicationId: 'app-1',
      petId: 'pet-1',
    });
  });

  it('keys an event on type, application and recipient, so it is stored once', async () => {
    await notifyOwner(prisma, 'app-1', 'APPLICATION_APPROVED');
    await notifyOwner(prisma, 'app-1', 'APPLICATION_APPROVED');
    const [first, second] = written();
    expect(first!.dedupeKey).toBe(second!.dedupeKey);
    expect(first!.userId).toBe('user-1');
    expect(written()).toHaveLength(2);
    expect(prismaMock.notification.createMany.mock.calls[0][0].skipDuplicates).toBe(true);
  });

  it('tells a new assignee, but not the one who assigned themselves or an unchanged one', async () => {
    const item = { applicationId: 'app-1', previousAssigneeId: null };
    await notifyAssigned(prisma, 'boss', [{ ...item, assigneeId: 'reviewer' }]);
    await notifyAssigned(prisma, 'boss', [{ ...item, assigneeId: 'boss' }]);
    await notifyAssigned(prisma, 'boss', [
      { ...item, assigneeId: 'reviewer', previousAssigneeId: 'reviewer' },
    ]);
    expect(written()).toEqual([
      expect.objectContaining({ adminId: 'reviewer', type: 'APPLICATION_ASSIGNED' }),
    ]);
  });

  it('tells the assigners about applications that lost their assignee', async () => {
    await notifyUnassigned(prisma, ['app-1']);
    expect(written().map((r) => [r.adminId, r.type])).toEqual([
      ['boss', 'ASSIGNMENT_NEEDED'],
      ['manager', 'ASSIGNMENT_NEEDED'],
    ]);
  });

  it('never fails the action that triggered it', async () => {
    const log = jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    prismaMock.notification.createMany.mockRejectedValue(new Error('down'));
    await expect(notifySubmitted(prisma, 'app-1')).resolves.toBeUndefined();
    expect(log).toHaveBeenCalled();
    log.mockRestore();
  });
});
