import { ApiProperty } from '@nestjs/swagger';
import { EventSeverity, EventStatus } from '@prisma/client';
import {
  IsDateString,
  IsEnum,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  Min,
} from 'class-validator';

export class IngestDetectionDto {
  @ApiProperty()
  @IsUUID()
  cameraId!: string;

  @ApiProperty()
  @IsUUID()
  modelId!: string;

  @ApiProperty({ example: 'fire_detected' })
  @IsString()
  eventType!: string;

  @ApiProperty({ enum: EventSeverity, default: EventSeverity.HIGH })
  @IsEnum(EventSeverity)
  severity!: EventSeverity;

  @ApiProperty({ example: 0.91 })
  @IsNumber()
  @Min(0)
  @Max(1)
  confidence!: number;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsDateString()
  occurredAt?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  snapshotKeyRaw?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  snapshotKeyAnnotated?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  snapshotBase64?: string;
}

export class WorkerIngestDetectionDto extends IngestDetectionDto {
  @ApiProperty()
  @IsUUID()
  organizationId!: string;
}

export class QueryEventsDto {
  @ApiProperty({ required: false })
  @IsOptional()
  @IsUUID()
  cameraId?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsUUID()
  siteId?: string;

  @ApiProperty({ enum: EventSeverity, required: false })
  @IsOptional()
  @IsEnum(EventSeverity)
  severity?: EventSeverity;

  @ApiProperty({ enum: EventStatus, required: false })
  @IsOptional()
  @IsEnum(EventStatus)
  status?: EventStatus;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  eventType?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsDateString()
  from?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsDateString()
  to?: string;
}

export class UpdateEventStatusDto {
  @ApiProperty({ enum: EventStatus })
  @IsEnum(EventStatus)
  status!: EventStatus;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsUUID()
  assignedTo?: string;
}

export class AddIncidentCommentDto {
  @ApiProperty({ example: 'Security team dispatched to Gate 2' })
  @IsString()
  comment!: string;

  @ApiProperty({ required: false, default: 'COMMENT' })
  @IsOptional()
  @IsString()
  actionType?: string;
}
