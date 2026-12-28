import { ApiProperty } from '@nestjs/swagger';
import {
  ExtinguisherSensitivity,
  ExtinguisherStatus,
  MonitoringZoneType,
} from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsEnum,
  IsInt,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';

export class ZonePointDto {
  @ApiProperty({ example: 0.1 })
  @IsNumber()
  @Min(0)
  @Max(1)
  x!: number;

  @ApiProperty({ example: 0.2 })
  @IsNumber()
  @Min(0)
  @Max(1)
  y!: number;
}

export class CreateMonitoringZoneDto {
  @ApiProperty()
  @IsUUID()
  cameraId!: string;

  @ApiProperty({ example: 'Factory Main Walkway' })
  @IsString()
  @MinLength(2)
  name!: string;

  @ApiProperty({ enum: MonitoringZoneType, default: MonitoringZoneType.YELLOW_LINE })
  @IsEnum(MonitoringZoneType)
  zoneType!: MonitoringZoneType;

  @ApiProperty({ type: [ZonePointDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ZonePointDto)
  polygon!: ZonePointDto[];

  @ApiProperty({ example: ['box', 'pallet', 'trolley', 'forklift'], required: false })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  targetClasses?: string[];

  @ApiProperty({ example: 30, default: 30 })
  @IsOptional()
  @IsInt()
  @Min(5)
  @Max(100)
  minOverlapPct?: number;

  @ApiProperty({ example: 300, default: 300 })
  @IsOptional()
  @IsInt()
  @Min(5)
  @Max(86400)
  maxDurationSec?: number;

  @ApiProperty({ example: 20, default: 20 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(300)
  occlusionGraceSec?: number;
}

export class UpdateMonitoringZoneDto {
  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  @MinLength(2)
  name?: string;

  @ApiProperty({ enum: MonitoringZoneType, required: false })
  @IsOptional()
  @IsEnum(MonitoringZoneType)
  zoneType?: MonitoringZoneType;

  @ApiProperty({ type: [ZonePointDto], required: false })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ZonePointDto)
  polygon?: ZonePointDto[];

  @ApiProperty({ required: false })
  @IsOptional()
  @IsInt()
  @Min(5)
  @Max(100)
  minOverlapPct?: number;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsInt()
  @Min(5)
  @Max(86400)
  maxDurationSec?: number;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(300)
  occlusionGraceSec?: number;
}

export class CreateExtinguisherStationDto {
  @ApiProperty()
  @IsUUID()
  siteId!: string;

  @ApiProperty()
  @IsUUID()
  cameraId!: string;

  @ApiProperty({ example: 'FE-001' })
  @IsString()
  @MinLength(2)
  stationCode!: string;

  @ApiProperty({ required: false, example: 'Main Hall Pillar 4' })
  @IsOptional()
  @IsString()
  locationLabel?: string;

  @ApiProperty({ example: { x1: 0.4, y1: 0.3, x2: 0.48, y2: 0.55 } })
  @IsObject()
  stationBbox!: Record<string, number>;

  @ApiProperty({ type: [ZonePointDto], required: false })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ZonePointDto)
  accessZone?: ZonePointDto[];

  @ApiProperty({ default: 30 })
  @IsOptional()
  @IsInt()
  @Min(5)
  missingThresholdSec?: number;

  @ApiProperty({ default: 300 })
  @IsOptional()
  @IsInt()
  @Min(5)
  visibilityThresholdSec?: number;

  @ApiProperty({ default: 180 })
  @IsOptional()
  @IsInt()
  @Min(10)
  accessThresholdSec?: number;

  @ApiProperty({ enum: ExtinguisherSensitivity, default: ExtinguisherSensitivity.BALANCED })
  @IsOptional()
  @IsEnum(ExtinguisherSensitivity)
  sensitivity?: ExtinguisherSensitivity;
}

export class UpdateExtinguisherStatusDto {
  @ApiProperty({ enum: ExtinguisherStatus })
  @IsEnum(ExtinguisherStatus)
  status!: ExtinguisherStatus;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsBoolean()
  cameraOnline?: boolean;
}

export class UpdateExtinguisherStationDto {
  @ApiProperty({ required: false })
  @IsOptional()
  @IsUUID()
  siteId?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsUUID()
  cameraId?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  @MinLength(2)
  stationCode?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  locationLabel?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsObject()
  stationBbox?: Record<string, number>;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsInt()
  @Min(5)
  missingThresholdSec?: number;
}
