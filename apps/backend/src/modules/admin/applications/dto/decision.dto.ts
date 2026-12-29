import { Transform, TransformFnParams } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsIn,
  IsString,
  Length,
  MaxLength,
} from 'class-validator';
import { REQUEST_DOCUMENT_CODES, RESPONSE_DEADLINE_DAYS, REVIEW_LIMITS } from '@petlanka/types';
import type {
  RejectApplicationBody,
  RequestDocumentCode,
  RequestInfoBody,
  ResponseDeadlineDays,
  ReviewNotesBody,
} from '@petlanka/types';
import { trim, trimEach } from '../../../address/dto/field.transforms';

/** `trimEach`, keeping one of each. */
const trimUnique = (params: TransformFnParams): unknown => {
  const list = trimEach(params);
  return Array.isArray(list) ? [...new Set<unknown>(list)] : list;
};

export class RejectApplicationDto implements RejectApplicationBody {
  @Transform(trim)
  @IsString()
  @Length(1, REVIEW_LIMITS.reason)
  reason!: string;
}

export class RequestInfoDto implements RequestInfoBody {
  @IsArray()
  @ArrayUnique()
  @IsIn(REQUEST_DOCUMENT_CODES, { each: true })
  documents!: RequestDocumentCode[];

  @Transform(trimUnique)
  @IsArray()
  @ArrayMaxSize(REVIEW_LIMITS.questions)
  @IsString({ each: true })
  @Length(1, REVIEW_LIMITS.question, { each: true })
  questions!: string[];

  @Transform(trim)
  @IsString()
  @Length(1, REVIEW_LIMITS.message)
  message!: string;

  @IsIn(RESPONSE_DEADLINE_DAYS)
  deadlineDays!: ResponseDeadlineDays;
}

export class ReviewNotesDto implements ReviewNotesBody {
  @Transform(trim)
  @IsString()
  @MaxLength(REVIEW_LIMITS.notes)
  notes!: string;
}
