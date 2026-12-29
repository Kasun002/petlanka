import { Transform } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsOptional, IsString, Length, MaxLength } from 'class-validator';
import { REVIEW_LIMITS } from '@petlanka/types';
import type { RespondFields } from '@petlanka/types';
import { trimEach } from '../../address/dto/field.transforms';

export class RespondDto implements RespondFields {
  @IsString()
  @MaxLength(64)
  requestId!: string;

  // a multipart field sent once arrives as a string, not an array
  @IsOptional()
  @Transform(trimEach)
  @IsArray()
  @ArrayMaxSize(REVIEW_LIMITS.questions)
  @IsString({ each: true })
  @Length(1, REVIEW_LIMITS.answer, { each: true })
  answers?: string[];
}
