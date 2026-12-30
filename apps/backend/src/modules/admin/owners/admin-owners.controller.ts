import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { OWNER_ROLES } from '@petlanka/types';
import type { AdminOwner, PaginatedResponse } from '@petlanka/types';
import { Roles } from '../../auth/decorators/roles.decorator';
import { JwtGuard } from '../../auth/guards/jwt.guard';
import { RolesGuard } from '../../auth/guards/roles.guard';
import { OwnersService } from '../../insights/owners.service';
import { ListAdminOwnersDto } from './dto/list-admin-owners.dto';

@Controller({ path: 'admin/owners', version: '1' })
@UseGuards(JwtGuard, RolesGuard)
export class AdminOwnersController {
  constructor(private readonly owners: OwnersService) {}

  @Get()
  @Roles(...OWNER_ROLES)
  list(@Query() query: ListAdminOwnersDto): Promise<PaginatedResponse<AdminOwner>> {
    return this.owners.list(query);
  }
}
