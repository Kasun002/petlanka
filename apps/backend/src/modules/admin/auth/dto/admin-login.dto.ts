import { IsEmail, IsString, MaxLength, MinLength } from 'class-validator';

export class AdminLoginDto {
  @IsEmail()
  @MaxLength(254)
  declare email: string;

  @IsString()
  @MinLength(8)
  declare password: string;
}
