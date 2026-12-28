import {
  IsEmail,
  IsOptional,
  IsString,
  Matches,
  MinLength,
  Validate,
  ValidateIf,
} from 'class-validator';
import { SL_PHONE_REGEX } from '@petlanka/types';
import { SriLankaAddressConstraint } from '../../../address/dto/address.dto';

export class UpdateProfileDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  declare fullName?: string;

  @IsOptional()
  @Matches(SL_PHONE_REGEX, { message: 'Enter a valid Sri Lanka mobile number (+94XXXXXXXXX)' })
  declare phone?: string;

  @IsOptional()
  @IsEmail()
  declare email?: string;

  @IsOptional()
  @IsString()
  declare province?: string;

  @IsOptional()
  @IsString()
  declare district?: string;

  @IsOptional()
  @IsString()
  @ValidateIf((o: UpdateProfileDto) => !!(o.province ?? o.district ?? o.city))
  @Validate(SriLankaAddressConstraint)
  declare city?: string;

  @IsOptional()
  @IsString()
  declare streetAddress?: string;
}
