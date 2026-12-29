import { Transform } from 'class-transformer';
import { IsNotEmpty, IsString, Matches, MaxLength, MinLength, Validate } from 'class-validator';
import { NIC_REGEX, NIC_REGEX_MESSAGE, RegisterClientRequest } from '@petlanka/types';
import { SriLankaAddressConstraint } from '../../../address/dto/address.dto';
import { trim, upperCaseNic } from '../../../address/dto/field.transforms';

export class RegisterClientDto implements RegisterClientRequest {
  @Transform(trim)
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  declare fullName: string;

  @Transform(upperCaseNic)
  @Matches(NIC_REGEX, { message: NIC_REGEX_MESSAGE })
  declare nic: string;

  @IsString()
  @IsNotEmpty()
  declare province: string;

  @IsString()
  @IsNotEmpty()
  declare district: string;

  @IsString()
  @IsNotEmpty()
  @Validate(SriLankaAddressConstraint)
  declare city: string;

  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  declare streetAddress: string;
}
