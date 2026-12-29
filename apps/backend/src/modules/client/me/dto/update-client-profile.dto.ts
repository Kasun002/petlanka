import { Transform } from 'class-transformer';
import { IsNotEmpty, IsString, Matches, MaxLength, MinLength, Validate, ValidateIf } from 'class-validator';
import { NIC_REGEX, NIC_REGEX_MESSAGE, UpdateClientProfileRequest } from '@petlanka/types';
import { SriLankaAddressConstraint } from '../../../address/dto/address.dto';
import { trim, upperCaseNic } from '../../../address/dto/field.transforms';

// ValidateIf rather than IsOptional: omitted is fine, null is not.
const Present = (): PropertyDecorator => ValidateIf((_, value) => value !== undefined);

// province/district/city are only valid as a set.
const AnyLocation = (): PropertyDecorator =>
  ValidateIf((o: UpdateClientProfileDto) =>
    [o.province, o.district, o.city].some((v) => v !== undefined),
  );

export class UpdateClientProfileDto implements UpdateClientProfileRequest {
  @Present()
  @Transform(trim)
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  declare fullName?: string;

  @Present()
  @Transform(upperCaseNic)
  @Matches(NIC_REGEX, { message: NIC_REGEX_MESSAGE })
  declare nic?: string;

  @AnyLocation()
  @IsString()
  @IsNotEmpty()
  declare province?: string;

  @AnyLocation()
  @IsString()
  @IsNotEmpty()
  declare district?: string;

  @AnyLocation()
  @IsString()
  @IsNotEmpty()
  @Validate(SriLankaAddressConstraint)
  declare city?: string;

  @Present()
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  declare streetAddress?: string;
}
