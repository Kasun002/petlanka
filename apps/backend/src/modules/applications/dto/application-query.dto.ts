import { IsOptional, IsString, MaxLength } from 'class-validator';
import type { ApplicationQuery } from '@petlanka/types';
import { PageQueryDto } from '../../pets/dto/page-query.dto';

export class ApplicationQueryDto extends PageQueryDto implements ApplicationQuery {
  @IsOptional()
  @IsString()
  @MaxLength(64)
  petId?: string;
}
