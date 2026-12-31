import { IsString, MaxLength } from 'class-validator';

export class NotificationIdDto {
  @IsString()
  @MaxLength(64)
  id!: string;
}
