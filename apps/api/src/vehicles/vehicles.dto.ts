import { ApiProperty } from '@nestjs/swagger';
import { MovementDirection, VehicleAuthStatus } from '@prisma/client';
import {
  IsDateString,
  IsEnum,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  Min,
  MinLength,
} from 'class-validator';

export class UpsertVehicleRecordDto {
  @ApiProperty({ example: 'MH12AB1234' })
  @IsString()
  @MinLength(2)
  plateNumber!: string;

  @ApiProperty({ example: 'truck', default: 'car' })
  @IsOptional()
  @IsString()
  vehicleType?: string;

  @ApiProperty({ enum: VehicleAuthStatus, default: VehicleAuthStatus.AUTHORIZED })
  @IsEnum(VehicleAuthStatus)
  authorizationStatus!: VehicleAuthStatus;

  @ApiProperty({ required: false, example: 'Logistics Fleet #4' })
  @IsOptional()
  @IsString()
  ownerName?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  notes?: string;
}

export class RecordVehicleMovementDto {
  @ApiProperty()
  @IsUUID()
  cameraId!: string;

  @ApiProperty({ example: 'MH12AB1234' })
  @IsString()
  @MinLength(2)
  plateNumber!: string;

  @ApiProperty({ example: 0.92 })
  @IsNumber()
  @Min(0)
  @Max(1)
  ocrConfidence!: number;

  @ApiProperty({ enum: MovementDirection, default: MovementDirection.ENTRY })
  @IsEnum(MovementDirection)
  direction!: MovementDirection;

  @ApiProperty({ required: false, example: 'trk-42' })
  @IsOptional()
  @IsString()
  trackerId?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsUUID()
  eventId?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsDateString()
  occurredAt?: string;
}

export class QueryVehicleMovementsDto {
  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  plateNumber?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsUUID()
  cameraId?: string;

  @ApiProperty({ enum: MovementDirection, required: false })
  @IsOptional()
  @IsEnum(MovementDirection)
  direction?: MovementDirection;
}
