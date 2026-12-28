import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import type { AuthenticatedUser } from '@petlanka/types';

@Injectable()
export class ClientTypeGuard implements CanActivate {
  canActivate(ctx: ExecutionContext): boolean {
    const user = ctx.switchToHttp().getRequest<{ user: AuthenticatedUser }>().user;
    return user?.type === 'client';
  }
}
