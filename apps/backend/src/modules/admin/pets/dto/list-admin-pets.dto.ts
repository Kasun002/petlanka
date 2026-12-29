import { Transform } from 'class-transformer';
import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { districts, PET_SPECIES, PET_STATUSES } from '@petlanka/types';
import type { AdminPetQuery, PetSpecies, PetStatus } from '@petlanka/types';
import { PageQueryDto } from '../../../pets/dto/page-query.dto';

const DISTRICT_NAMES = districts.map((district) => district.name_en);

export class ListAdminPetsDto extends PageQueryDto implements AdminPetQuery {
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MaxLength(100)
  search?: string;

  @IsOptional()
  @IsIn(PET_SPECIES)
  species?: PetSpecies;

  @IsOptional()
  @IsIn(PET_STATUSES)
  status?: PetStatus;

  @IsOptional()
  @IsIn(DISTRICT_NAMES)
  district?: string;
}
