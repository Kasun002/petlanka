import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import { RoleName } from '@petlanka/types';
import type { AdminPet, PaginatedResponse } from '@petlanka/types';
import { Roles } from '../../auth/decorators/roles.decorator';
import { JwtGuard } from '../../auth/guards/jwt.guard';
import { RolesGuard } from '../../auth/guards/roles.guard';
import { PetIdDto } from '../../pets/dto/pet-id.dto';
import { PetsService } from '../../pets/pets.service';
import { ListAdminPetsDto } from './dto/list-admin-pets.dto';

const ALL_ROLES = Object.values(RoleName);

@Controller({ path: 'admin/pets', version: '1' })
@UseGuards(JwtGuard, RolesGuard)
export class AdminPetsController {
  constructor(private readonly pets: PetsService) {}

  @Get()
  @Roles(...ALL_ROLES)
  list(@Query() query: ListAdminPetsDto): Promise<PaginatedResponse<AdminPet>> {
    return this.pets.listAll(query);
  }

  @Get(':id')
  @Roles(...ALL_ROLES)
  get(@Param() { id }: PetIdDto): Promise<AdminPet> {
    return this.pets.getAny(id);
  }
}
