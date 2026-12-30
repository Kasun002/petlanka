import type { Revenue } from '@petlanka/types';
import type { PrismaService } from '../../prisma/prisma.service';

/** Every fee paid in [from, to), whatever happened to the application: nothing is refunded. */
export async function revenueBetween(prisma: PrismaService, from: Date, to: Date): Promise<Revenue> {
  const where = { paidAt: { gte: from, lt: to } };
  const [sum, mocked] = await Promise.all([
    prisma.application.aggregate({ where, _sum: { feeAmount: true } }),
    prisma.application.count({ where: { ...where, mockPayment: true } }),
  ]);
  return { amount: sum._sum.feeAmount ?? 0, testData: mocked > 0 };
}
