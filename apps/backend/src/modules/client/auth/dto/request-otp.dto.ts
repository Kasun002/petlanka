import { Transform } from 'class-transformer';
import { canonicalPhone, lowerCaseEmail } from '../../../auth/dto-transforms';
import { IsEmail, IsMobilePhone, IsOptional, Matches, ValidateIf } from 'class-validator';
import { NIC_REGEX, NIC_REGEX_MESSAGE } from '@petlanka/types';

export class RequestOtpDto {
  @ValidateIf((_, value) => value !== undefined)
  @Transform(lowerCaseEmail)
  @IsEmail()
  email?: string;

  @ValidateIf((_, value) => value !== undefined)
  @Transform(canonicalPhone)
  @IsMobilePhone()
  phone?: string;

  @IsOptional()
  @Matches(NIC_REGEX, { message: NIC_REGEX_MESSAGE })
  nic?: string;
}
