import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { MANAGE_USERS_ROLES } from '@petlanka/types';
import type {
  AdminAccount,
  AuthenticatedUser,
  CreatedAdminAccount,
  PaginatedResponse,
} from '@petlanka/types';
import { AdminUsersService } from '../../admin-users/admin-users.service';
import { CurrentUser } from '../../auth/decorators/current-user.decorator';
import { Roles } from '../../auth/decorators/roles.decorator';
import { JwtGuard } from '../../auth/guards/jwt.guard';
import { RolesGuard } from '../../auth/guards/roles.guard';
import { AdminUserIdDto } from './dto/admin-user-id.dto';
import {
  CreateAdminAccountDto,
  ListAdminAccountsDto,
  UpdateAdminAccountDto,
} from './dto/admin-user.dto';

@Controller({ path: 'admin/users', version: '1' })
@UseGuards(JwtGuard, RolesGuard)
@Roles(...MANAGE_USERS_ROLES)
export class AdminUsersController {
  constructor(private readonly users: AdminUsersService) {}

  @Get()
  list(@Query() query: ListAdminAccountsDto): Promise<PaginatedResponse<AdminAccount>> {
    return this.users.list(query);
  }

  @Post()
  @Header('Cache-Control', 'no-store')
  create(
    @CurrentUser() actor: AuthenticatedUser,
    @Body() body: CreateAdminAccountDto,
  ): Promise<CreatedAdminAccount> {
    return this.users.create(actor.id, body);
  }

  @Patch(':id')
  update(
    @CurrentUser() actor: AuthenticatedUser,
    @Param() { id }: AdminUserIdDto,
    @Body() body: UpdateAdminAccountDto,
  ): Promise<AdminAccount> {
    return this.users.update(actor.id, id, body);
  }

  @Post(':id/deactivate')
  @HttpCode(200)
  deactivate(
    @CurrentUser() actor: AuthenticatedUser,
    @Param() { id }: AdminUserIdDto,
  ): Promise<AdminAccount> {
    return this.users.setActive(actor.id, id, false);
  }

  @Post(':id/reactivate')
  @HttpCode(200)
  reactivate(
    @CurrentUser() actor: AuthenticatedUser,
    @Param() { id }: AdminUserIdDto,
  ): Promise<AdminAccount> {
    return this.users.setActive(actor.id, id, true);
  }
}
