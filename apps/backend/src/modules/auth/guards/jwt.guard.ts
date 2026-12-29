import { ExecutionContext, Injectable } from '@nestjs/common';
import { PATH_METADATA } from '@nestjs/common/constants';
import { AuthGuard } from '@nestjs/passport';
import { AuthenticatedUser } from '@petlanka/types';

/** Verifies the JWT, then that its type matches the side of the API (`admin/...` or client). */
@Injectable()
export class JwtGuard extends AuthGuard('jwt') {
  override async canActivate(ctx: ExecutionContext): Promise<boolean> {
    if (!(await super.canActivate(ctx))) return false;
    const path = Reflect.getMetadata(PATH_METADATA, ctx.getClass()) as string;
    const { user } = ctx.switchToHttp().getRequest<{ user: AuthenticatedUser }>();
    return user.type === (path.startsWith('admin/') ? 'admin' : 'client');
  }
}
