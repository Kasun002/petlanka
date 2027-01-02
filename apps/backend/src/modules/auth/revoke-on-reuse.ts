import type { PrismaService } from '../../prisma/prisma.service';

// two tabs or a retried request may present a just-rotated token
const REUSE_GRACE_MS = 10_000;

/** A token revoked a while ago was presented again, so it may be stolen: end every session. */
export async function revokeOnReuse(prisma: PrismaService, tokenHash: string): Promise<void> {
  const old = await prisma.refreshToken.findUnique({ where: { token: tokenHash } });
  if (!old?.revokedAt || Date.now() - old.revokedAt.getTime() < REUSE_GRACE_MS) return;
  await prisma.refreshToken.updateMany({
    where: { ...(old.adminId ? { adminId: old.adminId } : { userId: old.userId }), revokedAt: null },
    data: { revokedAt: new Date() },
  });
}
