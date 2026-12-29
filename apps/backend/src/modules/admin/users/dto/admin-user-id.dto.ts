import { IsString, MaxLength } from 'class-validator';

export class AdminUserIdDto {
  @IsString()
  @MaxLength(50)
  id!: string;
}
