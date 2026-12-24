import { ApiProperty } from '@nestjs/swagger';
import { IsDateString, IsEnum, IsOptional, IsString, IsUUID, MinLength } from 'class-validator';

export enum ReportType {
  DAILY = 'DAILY',
  WEEKLY = 'WEEKLY',
  MONTHLY = 'MONTHLY',
  VEHICLE = 'VEHICLE',
  SECURITY = 'SECURITY',
  FIRE = 'FIRE',
  WORKER_SAFETY = 'WORKER_SAFETY',
  CAMERA_HEALTH = 'CAMERA_HEALTH',
  PRODUCTION = 'PRODUCTION',
}

export class AssistantChatDto {
  @ApiProperty({ example: 'How many critical alerts happened today?' })
  @IsString()
  @MinLength(2)
  message!: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsUUID()
  conversationId?: string;
}

export class NaturalSearchDto {
  @ApiProperty({ example: 'Find all fire or smoke alerts from this week' })
  @IsString()
  @MinLength(2)
  query!: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsDateString()
  from?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsDateString()
  to?: string;
}

export class GenerateReportDto {
  @ApiProperty({ enum: ReportType, default: ReportType.DAILY })
  @IsEnum(ReportType)
  reportType!: ReportType;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsUUID()
  siteId?: string;
}
