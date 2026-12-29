import { IsString, MaxLength } from 'class-validator';

export class PetIdDto {
  @IsString()
  @MaxLength(64)
  id!: string;
}
