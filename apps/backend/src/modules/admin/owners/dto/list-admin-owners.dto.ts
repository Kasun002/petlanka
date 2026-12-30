import { Transform } from 'class-transformer';
import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { districts } from '@petlanka/types';
import type { AdminOwnerQuery } from '@petlanka/types';
import { trim } from '../../../address/dto/field.transforms';
import { PageQueryDto } from '../../../pets/dto/page-query.dto';

const DISTRICT_NAMES = districts.map((district) => district.name_en);

export class ListAdminOwnersDto extends PageQueryDto implements AdminOwnerQuery {
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(100)
  search?: string;

  @IsOptional()
  @IsIn(DISTRICT_NAMES)
  district?: string;

  @IsOptional()
  @IsIn(['ACTIVE', 'INACTIVE'])
  status?: 'ACTIVE' | 'INACTIVE';
}
