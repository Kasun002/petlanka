import { Transform } from 'class-transformer';
import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { APPLICATION_STATUSES, districts } from '@petlanka/types';
import type { AdminApplicationQuery, ApplicationStatus } from '@petlanka/types';
import { trim } from '../../../address/dto/field.transforms';
import { PageQueryDto } from '../../../pets/dto/page-query.dto';

const DISTRICT_NAMES = districts.map((district) => district.name_en);

export class ListAdminApplicationsDto extends PageQueryDto implements AdminApplicationQuery {
  @IsOptional()
  @IsIn(APPLICATION_STATUSES)
  status?: ApplicationStatus;

  @IsOptional()
  @IsIn(DISTRICT_NAMES)
  district?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(100)
  search?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  assignee?: string;
}
