import { CallHandler, ExecutionContext, Injectable, Logger, NestInterceptor } from '@nestjs/common';
import type { AuthenticatedUser } from '@petlanka/types';
import type { Request } from 'express';
import { Observable, tap } from 'rxjs';
import { PrismaService } from '../../../prisma/prisma.service';

type AdminRequest = Request & { user?: AuthenticatedUser };

/**
 * Records successful admin changes and document downloads. Bodies are left out: they hold
 * passwords and personal data. A failed write is logged and never fails the action.
 */
@Injectable()
export class AuditInterceptor implements NestInterceptor {
  private readonly logger = new Logger(AuditInterceptor.name);

  constructor(private readonly prisma: PrismaService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const request = context.switchToHttp().getRequest<AdminRequest>();
    return next.handle().pipe(tap(() => void this.record(request)));
  }

  private async record({ user, method, route, params, ip }: AdminRequest): Promise<void> {
    const path = (route as { path?: string } | undefined)?.path ?? '';
    if (user?.type !== 'admin' || (method === 'GET' && !path.includes('/documents/'))) return;
    try {
      await this.prisma.auditLog.create({
        data: { adminId: user.id, role: user.role ?? '', method, route: path, params: { ...params }, ip },
      });
    } catch (error) {
      this.logger.error('Could not write the audit log', error instanceof Error ? error.stack : error);
    }
  }
}
