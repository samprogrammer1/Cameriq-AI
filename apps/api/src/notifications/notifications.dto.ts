import { ApiProperty } from '@nestjs/swagger';
import { NotificationChannel } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsEnum,
  IsObject,
  IsOptional,
  IsString,
  MinLength,
  ValidateNested,
} from 'class-validator';

export class NotificationActionDto {
  @ApiProperty({ enum: NotificationChannel })
  @IsEnum(NotificationChannel)
  channel!: NotificationChannel;

  @ApiProperty({ example: 'security@acme.com' })
  @IsString()
  recipient!: string;
}

export class CreateNotificationRuleDto {
  @ApiProperty({ example: 'After-hours Warehouse Person Alert' })
  @IsString()
  @MinLength(2)
  name!: string;

  @ApiProperty({ default: true })
  @IsOptional()
  @IsBoolean()
  enabled?: boolean;

  @ApiProperty({
    example: {
      operator: 'AND',
      conditions: [
        { field: 'eventType', value: 'person_detected' },
        { field: 'timeRange', value: '22:00-06:00' },
      ],
    },
  })
  @IsObject()
  conditionsJson!: Record<string, unknown>;

  @ApiProperty({ type: [NotificationActionDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => NotificationActionDto)
  actions!: NotificationActionDto[];
}
