import { Type } from 'class-transformer';
import { IsBoolean, IsOptional, IsString, Matches, MaxLength, ValidateNested } from 'class-validator';

export class EventWordsDto {
  /** Empty: back to the words we wrote */
  @IsOptional() @IsString() @MaxLength(60) title?: string;
  @IsOptional() @IsString() @MaxLength(150) message?: string;
}
export class EventSettingDto {
  @IsOptional() @IsBoolean() on?: boolean;
  @IsOptional() @Matches(/^([01]\d|2[0-3]):[0-5]\d$/) time?: string;
  /** The day for that year */
  @IsOptional() @Matches(/^20\d\d-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/) date?: string;
  @IsOptional() @ValidateNested() @Type(() => EventWordsDto) fr?: EventWordsDto;
  @IsOptional() @ValidateNested() @Type(() => EventWordsDto) en?: EventWordsDto;
  @IsOptional() @ValidateNested() @Type(() => EventWordsDto) ownerFr?: EventWordsDto;
  @IsOptional() @ValidateNested() @Type(() => EventWordsDto) ownerEn?: EventWordsDto;
}
