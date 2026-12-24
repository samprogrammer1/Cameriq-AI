import { ApiProperty } from '@nestjs/swagger';
import { EventSeverity } from '@prisma/client';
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
  Max,
  Min,
  ValidateNested,
} from 'class-validator';

export class PointDto {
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

export class PolygonZoneDto {
  @ApiProperty({ example: 'Main Gate Entry' })
  @IsString()
  name!: string;

  @ApiProperty({ type: [PointDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PointDto)
  points!: PointDto[];
}

export class UpsertCameraAiConfigDto {
  @ApiProperty({ example: true })
  @IsBoolean()
  enabled!: boolean;

  @ApiProperty({ example: 0.5, minimum: 0.05, maximum: 1 })
  @IsNumber()
  @Min(0.05)
  @Max(1)
  confidenceThreshold!: number;

  @ApiProperty({ example: 2, minimum: 1, maximum: 30 })
  @IsInt()
  @Min(1)
  @Max(30)
  processingFps!: number;

  @ApiProperty({ type: [PolygonZoneDto], required: false })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PolygonZoneDto)
  detectionZones?: PolygonZoneDto[];

  @ApiProperty({ type: [PolygonZoneDto], required: false })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PolygonZoneDto)
  exclusionZones?: PolygonZoneDto[];

  @ApiProperty({ required: false })
  @IsOptional()
  @IsObject()
  scheduleJson?: Record<string, unknown>;

  @ApiProperty({ enum: EventSeverity, required: false })
  @IsOptional()
  @IsEnum(EventSeverity)
  severityOverride?: EventSeverity;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsObject()
  modelParams?: Record<string, unknown>;
}
