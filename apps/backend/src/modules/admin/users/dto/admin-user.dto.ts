import { Transform, TransformFnParams } from 'class-transformer';
import { IsEmail, IsIn, IsOptional, IsString, Length, MaxLength, ValidateIf } from 'class-validator';
import { ADMIN_NAME_MAX, districts, RoleName } from '@petlanka/types';
import type {
  AdminAccountQuery,
  CreateAdminAccountBody,
  UpdateAdminAccountBody,
} from '@petlanka/types';
import { trim } from '../../../address/dto/field.transforms';
import { PageQueryDto } from '../../../pets/dto/page-query.dto';

const DISTRICT_NAMES = districts.map((district) => district.name_en);
const ROLES = Object.values(RoleName);

const email = ({ value }: TransformFnParams): unknown =>
  typeof value === 'string' ? value.trim().toLowerCase() : value;

/** Optional but never null: the column is required. */
const present = (_: object, value: unknown): boolean => value !== undefined;

export class CreateAdminAccountDto implements CreateAdminAccountBody {
  @Transform(email)
  @IsEmail()
  @MaxLength(254)
  email!: string;

  @Transform(trim)
  @IsString()
  @Length(1, ADMIN_NAME_MAX)
  firstName!: string;

  @Transform(trim)
  @IsString()
  @Length(1, ADMIN_NAME_MAX)
  lastName!: string;

  @IsIn(ROLES)
  role!: RoleName;

  @IsOptional()
  @IsIn(DISTRICT_NAMES)
  district?: string;
}

export class UpdateAdminAccountDto implements UpdateAdminAccountBody {
  @ValidateIf(present)
  @Transform(trim)
  @IsString()
  @Length(1, ADMIN_NAME_MAX)
  firstName?: string;

  @ValidateIf(present)
  @Transform(trim)
  @IsString()
  @Length(1, ADMIN_NAME_MAX)
  lastName?: string;

  @ValidateIf(present)
  @IsIn(ROLES)
  role?: RoleName;

  @IsOptional()
  @IsIn(DISTRICT_NAMES)
  district?: string | null;
}

export class ListAdminAccountsDto extends PageQueryDto implements AdminAccountQuery {
  @IsOptional()
  @IsIn(ROLES)
  role?: RoleName;

  @IsOptional()
  @IsIn(DISTRICT_NAMES)
  district?: string;

  @IsOptional()
  @IsIn(['ACTIVE', 'INACTIVE'])
  status?: 'ACTIVE' | 'INACTIVE';

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(100)
  search?: string;
}
