import { Controller, ExecutionContext } from '@nestjs/common';
import { JwtGuard } from './jwt.guard';

@Controller({ path: 'client/me' })
class ClientCtl {}
@Controller({ path: 'admin/auth' })
class AdminCtl {}

// Passport itself is stubbed (ESM), so this covers only the audience check.
const run = (cls: object, type: 'client' | 'admin'): Promise<boolean> =>
  new JwtGuard().canActivate({
    getClass: () => cls,
    switchToHttp: () => ({ getRequest: () => ({ user: { id: 'x', type } }) }),
  } as unknown as ExecutionContext) as Promise<boolean>;

describe('JwtGuard audience', () => {
  it.each([
    [ClientCtl, 'client', true],
    [ClientCtl, 'admin', false],
    [AdminCtl, 'admin', true],
    [AdminCtl, 'client', false],
  ] as const)('%p with a %s token', async (cls, type, allowed) => {
    await expect(run(cls, type)).resolves.toBe(allowed);
  });
});
