import { IsEmail, IsMobilePhone, IsString, Length, ValidateIf } from 'class-validator';

export class VerifyOtpDto {
  @ValidateIf((_, value) => value !== undefined)
  @IsEmail()
  declare email?: string;

  @ValidateIf((_, value) => value !== undefined)
  @IsMobilePhone()
  declare phone?: string;

  @IsString()
  @Length(6, 6)
  declare code: string;
}
