import { IsNotEmpty, IsString, MinLength } from 'class-validator';

export class RespondApplicationDto {
  @IsString()
  @IsNotEmpty()
  @MinLength(1)
  declare text: string;
}
