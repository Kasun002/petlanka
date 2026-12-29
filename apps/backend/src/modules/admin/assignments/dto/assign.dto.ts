import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsString,
  MaxLength,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { ASSIGN_BATCH_MAX } from '@petlanka/types';
import type { AssignApplicationsBody } from '@petlanka/types';

class AssignmentDto {
  @IsString()
  @MaxLength(50)
  applicationId!: string;

  @IsString()
  @MaxLength(50)
  assigneeId!: string;

  // required: null means "I saw it unassigned"
  @ValidateIf((_, value) => value !== null)
  @IsString()
  @MaxLength(50)
  previousAssigneeId!: string | null;
}

export class AssignApplicationsDto implements AssignApplicationsBody {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(ASSIGN_BATCH_MAX)
  @ArrayUnique((item: AssignmentDto) => item?.applicationId)
  @ValidateNested({ each: true })
  @Type(() => AssignmentDto)
  assignments!: AssignmentDto[];
}
