import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import type { AuthenticatedUser, PaginatedResponse, Pet } from '@petlanka/types';
import { CurrentUser } from '../../auth/decorators/current-user.decorator';
import { JwtGuard } from '../../auth/guards/jwt.guard';
import { PageQueryDto } from '../../pets/dto/page-query.dto';
import { PetIdDto } from '../../pets/dto/pet-id.dto';
import { PetsService } from '../../pets/pets.service';

@Controller({ path: 'client/pets', version: '1' })
@UseGuards(JwtGuard)
export class ClientPetsController {
  constructor(private readonly pets: PetsService) {}

  @Get()
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: PageQueryDto,
  ): Promise<PaginatedResponse<Pet>> {
    return this.pets.listOwn(user.id, query);
  }

  @Get(':id')
  get(@CurrentUser() user: AuthenticatedUser, @Param() { id }: PetIdDto): Promise<Pet> {
    return this.pets.getOwn(user.id, id);
  }
}
