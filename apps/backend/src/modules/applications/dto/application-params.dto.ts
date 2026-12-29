import { IsString, MaxLength } from 'class-validator';

export class ApplicationIdDto {
  @IsString()
  @MaxLength(64)
  id!: string;
}

export class DocumentParamsDto extends ApplicationIdDto {
  @IsString()
  @MaxLength(64)
  documentId!: string;
}
