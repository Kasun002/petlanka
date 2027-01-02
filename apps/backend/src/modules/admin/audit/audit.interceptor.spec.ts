import type { CallHandler, ExecutionContext } from '@nestjs/common';
import { lastValueFrom, of } from 'rxjs';
import type { PrismaService } from '../../../prisma/prisma.service';
import { prismaMock } from '../../../test/prisma-mock';
import { AuditInterceptor } from './audit.interceptor';

const admin = { id: 'a1', type: 'admin', role: 'ADMIN' };
const approve = '/api/v1/admin/applications/:id/approve';

const run = (request: object): Promise<unknown> => {
  const context = { switchToHttp: (): object => ({ getRequest: (): object => request }) } as unknown as ExecutionContext;
  const next: CallHandler = { handle: () => of('ok') };
  const interceptor = new AuditInterceptor(prismaMock as unknown as PrismaService);
  return lastValueFrom(interceptor.intercept(context, next));
};

describe('AuditInterceptor', () => {
  beforeEach(() => jest.clearAllMocks());

  it('records who changed what, without the body', async () => {
    await run({ user: admin, method: 'POST', route: { path: approve }, params: { id: 'x' }, ip: '::1', body: {} });
    expect(prismaMock.auditLog.create).toHaveBeenCalledWith({
      data: { adminId: 'a1', role: 'ADMIN', method: 'POST', route: approve, params: { id: 'x' }, ip: '::1' },
    });
  });

  it.each([
    [{ user: admin, method: 'GET', route: { path: '/api/v1/admin/pets' } }, 0],
    [{ user: admin, method: 'GET', route: { path: '/api/v1/admin/applications/:id/documents/:documentId' } }, 1],
    [{ user: { id: 'u1', type: 'client' }, method: 'POST', route: { path: '/x' } }, 0],
    [{ method: 'POST', route: { path: '/api/v1/admin/auth/login' } }, 0],
  ])('%p is recorded %p time(s)', async (request, times) => {
    await run(request);
    expect(prismaMock.auditLog.create).toHaveBeenCalledTimes(times);
  });

  it('does not fail the action when the log cannot be written', async () => {
    prismaMock.auditLog.create.mockRejectedValueOnce(new Error('down'));
    await expect(run({ user: admin, method: 'POST', route: { path: approve } })).resolves.toBe('ok');
  });
});
