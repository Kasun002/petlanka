import { Controller, Get, HttpCode, Param, Post, Query, UseGuards } from '@nestjs/common';
import { RoleName } from '@petlanka/types';
import type { AuthenticatedUser, NotificationList } from '@petlanka/types';
import { CurrentUser } from '../../auth/decorators/current-user.decorator';
import { Roles } from '../../auth/decorators/roles.decorator';
import { JwtGuard } from '../../auth/guards/jwt.guard';
import { RolesGuard } from '../../auth/guards/roles.guard';
import { NotificationIdDto } from '../../notifications/notification-id.dto';
import { NotificationsService } from '../../notifications/notifications.service';
import { PageQueryDto } from '../../pets/dto/page-query.dto';

@Controller({ path: 'admin/notifications', version: '1' })
@UseGuards(JwtGuard, RolesGuard)
@Roles(...Object.values(RoleName))
export class AdminNotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Get()
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: PageQueryDto,
  ): Promise<NotificationList> {
    return this.notifications.list(user, query);
  }

  @Post('read-all')
  @HttpCode(204)
  readAll(@CurrentUser() user: AuthenticatedUser): Promise<void> {
    return this.notifications.markAllRead(user);
  }

  @Post(':id/read')
  @HttpCode(204)
  read(
    @CurrentUser() user: AuthenticatedUser,
    @Param() { id }: NotificationIdDto,
  ): Promise<void> {
    return this.notifications.markRead(user, id);
  }
}
