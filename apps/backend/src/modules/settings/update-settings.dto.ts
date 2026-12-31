import { Transform, Type } from 'class-transformer';
import {
  ArrayNotEmpty,
  ArrayUnique,
  IsArray,
  IsDefined,
  IsIn,
  IsInt,
  IsObject,
  IsString,
  Length,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import {
  districts,
  SETTINGS_LIMITS,
  SUPPORT_EMAIL_REGEX,
  SUPPORT_PHONE_REGEX,
} from '@petlanka/types';
import type { UpdateSettingsBody } from '@petlanka/types';
import { trim } from '../address/dto/field.transforms';

const DISTRICTS = districts.map((district) => district.name_en);
const { organisationName, officeHours, minFee, maxFee } = SETTINGS_LIMITS;

class FeePairDto {
  @IsInt()
  @Min(minFee)
  @Max(maxFee)
  sterilised!: number;

  @IsInt()
  @Min(minFee)
  @Max(maxFee)
  unsterilised!: number;
}

class FeesDto {
  @IsDefined()
  @IsObject()
  @ValidateNested()
  @Type(() => FeePairDto)
  ONE_YEAR!: FeePairDto;

  @IsDefined()
  @IsObject()
  @ValidateNested()
  @Type(() => FeePairDto)
  THREE_YEAR!: FeePairDto;
}

export class UpdateSettingsDto implements UpdateSettingsBody {
  @Transform(trim)
  @IsString()
  @Length(1, organisationName)
  organisationName!: string;

  @Transform(trim)
  @IsString()
  @Matches(SUPPORT_EMAIL_REGEX, { message: 'supportEmail must be an email address or empty' })
  @MaxLength(254)
  supportEmail!: string;

  @Transform(trim)
  @IsString()
  @Matches(SUPPORT_PHONE_REGEX, { message: 'supportPhone must be a phone number or empty' })
  supportPhone!: string;

  @Transform(trim)
  @IsString()
  @MaxLength(officeHours)
  officeHours!: string;

  @IsArray()
  @ArrayNotEmpty()
  @ArrayUnique()
  @IsIn(DISTRICTS, { each: true })
  districts!: string[];

  @IsDefined()
  @IsObject()
  @ValidateNested()
  @Type(() => FeesDto)
  fees!: FeesDto;
}
