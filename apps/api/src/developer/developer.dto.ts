import { ApiProperty } from '@nestjs/swagger';
import { IsArray, IsOptional, IsString, IsUrl, MinLength } from 'class-validator';

export class CreateApiKeyDto {
  @ApiProperty({ example: 'ERP Integration Key' })
  @IsString()
  @MinLength(2)
  name!: string;

  @ApiProperty({ example: ['events:read', 'cameras:read'] })
  @IsArray()
  @IsString({ each: true })
  scopes!: string[];
}

export class CreateWebhookDto {
  @ApiProperty({ example: 'https://erp.company.com/webhooks/cameriq' })
  @IsUrl({ require_tld: false })
  url!: string;

  @ApiProperty({ example: ['event.created', 'camera.status'] })
  @IsArray()
  @IsString({ each: true })
  events!: string[];

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  secret?: string;
}
