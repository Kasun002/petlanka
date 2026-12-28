import { IsDateString, IsEnum, IsOptional, IsString, MinLength, ValidateIf } from 'class-validator';
import { PetSpecies } from '@petlanka/types';

export class CreateApplicationDto {
  // RENEWAL: provide existing petId. Pet must belong to current user.
  @IsOptional()
  @IsString()
  declare petId?: string;

  // NEW: required when petId is not provided — creates a new pet
  @ValidateIf((o: CreateApplicationDto) => !o.petId)
  @IsString()
  @MinLength(1)
  declare petName?: string;

  @ValidateIf((o: CreateApplicationDto) => !o.petId)
  @IsEnum(PetSpecies, { message: 'species must be one of: DOG, CAT, BIRD, RABBIT, OTHER' })
  declare species?: PetSpecies;

  @ValidateIf((o: CreateApplicationDto) => !o.petId)
  @IsString()
  @MinLength(1)
  declare breed?: string;

  @ValidateIf((o: CreateApplicationDto) => !o.petId)
  @IsDateString({}, { message: 'dob must be a valid date string (YYYY-MM-DD)' })
  declare dob?: string;

  @IsOptional()
  @IsString()
  declare microchip?: string;
}
