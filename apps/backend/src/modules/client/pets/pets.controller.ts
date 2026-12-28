import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import { JwtGuard } from '../../auth/guards/jwt.guard';
import { ClientTypeGuard } from '../../auth/guards/client-type.guard';
import { CurrentUser } from '../../auth/decorators/current-user.decorator';
import type { AuthenticatedUser, PetDetailDto, PetSummaryDto } from '@petlanka/types';
import { PetsService } from './pets.service';

@UseGuards(JwtGuard, ClientTypeGuard)
@Controller({ path: 'client/pets', version: '1' })
export class PetsController {
  constructor(private readonly pets: PetsService) {}

  @Get()
  listPets(@CurrentUser() user: AuthenticatedUser): Promise<PetSummaryDto[]> {
    return this.pets.listPets(user.id);
  }

  @Get(':id')
  getPet(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') petId: string,
  ): Promise<PetDetailDto> {
    return this.pets.getPet(user.id, petId);
  }
}
