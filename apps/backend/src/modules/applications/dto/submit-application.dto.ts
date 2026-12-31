import { Transform, TransformFnParams, Type } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsISO8601,
  IsOptional,
  IsString,
  Length,
  Matches,
  Validate,
  ValidateIf,
  ValidationArguments,
  ValidatorConstraint,
  ValidatorConstraintInterface,
} from 'class-validator';
import { cities, districts, MICROCHIP_REGEX, PAYMENT_METHODS, PET_SPECIES } from '@petlanka/types';
import type {
  LicenceType,
  PaymentMethod,
  PetSex,
  PetSpecies,
  SubmitApplicationFields,
} from '@petlanka/types';
import { trim } from '../../address/dto/field.transforms';

const toBoolean = ({ value }: TransformFnParams): unknown =>
  value === 'true' ? true : value === 'false' ? false : value;
const upperCase = ({ value }: TransformFnParams): unknown =>
  typeof value === 'string' ? value.trim().toUpperCase() : value;
const hasPlace = (o: SubmitApplicationDto): boolean =>
  o.city !== undefined || o.district !== undefined;

@ValidatorConstraint({ name: 'cityInDistrict' })
class CityInDistrict implements ValidatorConstraintInterface {
  validate(city: unknown, { object }: ValidationArguments): boolean {
    const { district } = object as SubmitApplicationDto;
    const found = districts.find((d) => d.name_en === district);
    return cities.some((c) => c.name_en === city && c.district_id === found?.id);
  }

  defaultMessage(): string {
    return 'city and district must be a valid Sri Lanka combination';
  }
}

export class SubmitApplicationDto implements SubmitApplicationFields {
  @Matches(/^[A-Za-z0-9-]{8,64}$/)
  submissionId!: string;

  @Transform(trim)
  @IsString()
  @Length(1, 50)
  name!: string;

  @IsIn(PET_SPECIES)
  species!: PetSpecies;

  @Transform(trim)
  @IsString()
  @Length(1, 60)
  breed!: string;

  @Transform(trim)
  @IsString()
  @Length(1, 40)
  colour!: string;

  @IsIn(['Male', 'Female'])
  sex!: PetSex;

  @Transform(toBoolean)
  @IsBoolean()
  sterilised!: boolean;

  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'dob must be YYYY-MM-DD' })
  @IsISO8601({ strict: true })
  dob!: string;

  @Transform(upperCase)
  @Matches(MICROCHIP_REGEX, { message: 'microchip must be 8-30 letters, digits or hyphens' })
  microchip!: string;

  @ValidateIf(hasPlace)
  @Validate(CityInDistrict)
  city?: string;

  @ValidateIf(hasPlace)
  @IsString()
  district?: string;

  @IsIn(['ONE_YEAR', 'THREE_YEAR'])
  licenceType!: LicenceType;

  @IsIn(PAYMENT_METHODS)
  paymentMethod!: PaymentMethod;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  expectedFee?: number;
}
