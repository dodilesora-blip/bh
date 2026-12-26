import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsIn, IsInt, IsMongoId, IsNumber, IsOptional, IsString, Matches, Max, MaxLength, Min, ValidateNested } from 'class-validator';
import { CHANNELS, DEVICES, SERVICES } from './audience.rules';
import type { Channel, Device, Service } from './audience.rules';

export class AudienceActDto {
  /** Messages and bookings aren't accepted here: they are read from the real ones */
  @IsIn(['search', 'view', 'contact']) action: 'search' | 'view' | 'contact';
  /** How long ago, in milliseconds (kept back while offline) */
  @IsOptional() @IsInt() @Min(0) @Max(7 * 86_400_000) ago?: number;
  @IsOptional() @IsMongoId() propertyId?: string;
  @IsOptional() @IsIn(SERVICES as unknown as string[]) service?: Service;
  @IsOptional() @IsString() @MaxLength(80) place?: string;
}

export class AudienceTrackDto {
  @Matches(/^[a-z0-9-]{16,40}$/i) visitorId: string;
  @IsIn(DEVICES as unknown as string[]) device: Device;
  @IsOptional() @IsIn(['en', 'fr', 'ar']) lang?: string;
  @IsOptional() @Matches(/^[A-Z]{2}$/) country?: string;
  @IsOptional() @IsString() @MaxLength(80) city?: string;
  @IsOptional() @IsString() @MaxLength(80) area?: string;
  @IsOptional() @IsNumber() @Min(-90) @Max(90) lat?: number;
  @IsOptional() @IsNumber() @Min(-180) @Max(180) lng?: number;
  @IsOptional() @IsIn(CHANNELS as unknown as string[]) channel?: Channel;
  @IsOptional() @IsString() @MaxLength(60) campaign?: string;
  @IsOptional() @IsIn(CHANNELS as unknown as string[]) heard?: Channel;
  @IsArray() @ArrayMaxSize(30) @ValidateNested({ each: true }) @Type(() => AudienceActDto) acts: AudienceActDto[];
}

export class AudienceReportDto {
  @ApiPropertyOptional({ description: 'First day, 2026-12-01' }) @Matches(/^\d{4}-\d{2}-\d{2}$/) from: string;
  @ApiPropertyOptional({ description: 'Last day, included' }) @Matches(/^\d{4}-\d{2}-\d{2}$/) to: string;
  @IsOptional() @Matches(/^([A-Z]{2}|abroad)$/) country?: string;
  @IsOptional() @IsString() @MaxLength(80) city?: string;
  @IsOptional() @IsIn(DEVICES as unknown as string[]) device?: Device;
  @IsOptional() @IsIn(SERVICES as unknown as string[]) service?: Service;
}

export class LeaveOutDto {
  @IsString() @MaxLength(200) account: string;
}
