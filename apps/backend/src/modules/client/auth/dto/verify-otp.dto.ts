import { Transform } from 'class-transformer';
import { canonicalPhone, lowerCaseEmail } from '../../../auth/dto-transforms';
import { IsEmail, IsMobilePhone, IsString, Length, ValidateIf } from 'class-validator';

export class VerifyOtpDto {
  @ValidateIf((_, value) => value !== undefined)
  @Transform(lowerCaseEmail)
  @IsEmail()
  declare email?: string;

  @ValidateIf((_, value) => value !== undefined)
  @Transform(canonicalPhone)
  @IsMobilePhone()
  declare phone?: string;

  @IsString()
  @Length(6, 6)
  declare code: string;
}
