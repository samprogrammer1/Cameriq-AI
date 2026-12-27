import { ApiProperty } from '@nestjs/swagger';
import { AiProcessingStatus, CameraType, PermissionAction, PermissionEffect } from '@prisma/client';
import {
  IsBoolean,
  IsDateString,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  Min,
  MinLength,
} from 'class-validator';

export class CreateCameraDto {
  @ApiProperty({ example: 'Main Gate ANPR' })
  @IsString()
  @MinLength(2)
  name!: string;

  @ApiProperty()
  @IsUUID()
  siteId!: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsUUID()
  buildingId?: string;

  @ApiProperty({ required: false, example: 'Ground' })
  @IsOptional()
  @IsString()
  floor?: string;

  @ApiProperty({ required: false, example: 'North Gate Entry' })
  @IsOptional()
  @IsString()
  locationLabel?: string;

  @ApiProperty({ enum: CameraType, default: CameraType.RTSP })
  @IsEnum(CameraType)
  cameraType!: CameraType;

  @ApiProperty({ example: 'rtsp://192.168.1.50:554/stream1' })
  @IsString()
  rtspUrl!: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  username?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  password?: string;

  @ApiProperty({ required: false, example: '1920x1080' })
  @IsOptional()
  @IsString()
  resolution?: string;

  @ApiProperty({ required: false, example: 25 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(120)
  fps?: number;
}

export class UpdateCameraDto {
  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  @MinLength(2)
  name?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  floor?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  locationLabel?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  resolution?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(120)
  fps?: number;

  @ApiProperty({ required: false, enum: AiProcessingStatus })
  @IsOptional()
  @IsEnum(AiProcessingStatus)
  aiStatus?: AiProcessingStatus;
}

export class AssignCameraPermissionDto {
  @ApiProperty()
  @IsUUID()
  userId!: string;

  @ApiProperty({ enum: PermissionAction })
  @IsEnum(PermissionAction)
  action!: PermissionAction;

  @ApiProperty({ enum: PermissionEffect, default: PermissionEffect.ALLOW })
  @IsEnum(PermissionEffect)
  effect!: PermissionEffect;

  @ApiProperty({ required: false, description: 'ISO timestamp when temporary access expires' })
  @IsOptional()
  @IsDateString()
  expiresAt?: string;

  @ApiProperty({ required: false, description: 'Cron expression for time-windowed access' })
  @IsOptional()
  @IsString()
  scheduleCron?: string;

  @ApiProperty({ required: false, default: false })
  @IsOptional()
  @IsBoolean()
  isEmergency?: boolean;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  reason?: string;
}

export enum NvrBrand {
  HIKVISION = 'HIKVISION',
  DAHUA = 'DAHUA',
  CP_PLUS = 'CP_PLUS',
  UNIVIEW = 'UNIVIEW',
  GENERIC = 'GENERIC',
}

export class BulkCameraItemDto {
  @ApiProperty({ example: 'Warehouse Bay 1' })
  @IsString()
  @MinLength(2)
  name!: string;

  @ApiProperty({ example: 'rtsp://192.168.1.50:554/stream1' })
  @IsString()
  rtspUrl!: string;

  @ApiProperty({ enum: CameraType, default: CameraType.RTSP })
  @IsOptional()
  @IsEnum(CameraType)
  cameraType?: CameraType;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  username?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  password?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  locationLabel?: string;
}

export class BulkCreateCamerasDto {
  @ApiProperty()
  @IsUUID()
  siteId!: string;

  @ApiProperty({ type: [BulkCameraItemDto] })
  cameras!: BulkCameraItemDto[];
}

export class BulkNvrImportDto {
  @ApiProperty()
  @IsUUID()
  siteId!: string;

  @ApiProperty({ example: 'Main Factory NVR' })
  @IsString()
  @MinLength(2)
  namePrefix!: string;

  @ApiProperty({ example: '192.168.1.100' })
  @IsString()
  host!: string;

  @ApiProperty({ example: 554, default: 554 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(65535)
  port?: number;

  @ApiProperty({ enum: NvrBrand, default: NvrBrand.HIKVISION })
  @IsEnum(NvrBrand)
  brand!: NvrBrand;

  @ApiProperty({ example: 1, default: 1 })
  @IsInt()
  @Min(1)
  @Max(128)
  startChannel!: number;

  @ApiProperty({ example: 16, default: 16 })
  @IsInt()
  @Min(1)
  @Max(128)
  endChannel!: number;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  username?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  password?: string;

  @ApiProperty({ required: false, default: true, description: 'Use sub-stream (lower bandwidth) for AI' })
  @IsOptional()
  @IsBoolean()
  useSubStream?: boolean;
}
