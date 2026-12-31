import { PrismaService } from '../../prisma/prisma.service';
import { prismaMock } from '../../test/prisma-mock';
import { closeOverdue } from './application-expiry';

const prisma = prismaMock as unknown as PrismaService;

describe('closeOverdue', () => {
  beforeEach(() => jest.resetAllMocks());

  it('notifies the owners of exactly the applications this call closed', async () => {
    prismaMock.application.updateMany.mockResolvedValue({ count: 1 });
    prismaMock.application.findMany.mockResolvedValue([
      { id: 'app-1', ownerId: 'user-1', petId: 'pet-1' },
    ]);
    await closeOverdue(prisma);
    const { data } = prismaMock.application.updateMany.mock.calls[0][0];
    expect(prismaMock.application.findMany.mock.calls[0][0].where).toEqual({
      status: 'CLOSED',
      decidedAt: data.decidedAt,
    });
    expect(prismaMock.notification.createMany.mock.calls[0][0].data).toEqual([
      expect.objectContaining({ userId: 'user-1', type: 'APPLICATION_CLOSED' }),
    ]);
  });

  it('notifies nobody when nothing was overdue', async () => {
    prismaMock.application.updateMany.mockResolvedValue({ count: 0 });
    await closeOverdue(prisma);
    expect(prismaMock.notification.createMany).not.toHaveBeenCalled();
  });
});
