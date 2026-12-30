import { ApiProperty } from '@nestjs/swagger';
import { PermissionAction, UserStatus } from '@prisma/client';
import { IsArray, IsEmail, IsEnum, IsOptional, IsString, IsUUID, MinLength } from 'class-validator';

export class CreateSiteDto {
  @ApiProperty({ example: 'Pune Manufacturing Plant' })
  @IsString()
  @MinLength(2)
  name!: string;

  @ApiProperty({ example: 'Asia/Kolkata', required: false })
  @IsOptional()
  @IsString()
  timezone?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  address?: string;
}

export class CreateUserDto {
  @ApiProperty({ example: 'security.lead@acme.com' })
  @IsEmail()
  email!: string;

  @ApiProperty({ example: 'Alex Mercer' })
  @IsString()
  @MinLength(2)
  fullName!: string;

  @ApiProperty({ minLength: 8 })
  @IsString()
  @MinLength(8)
  password!: string;

  @ApiProperty({ example: 'security_manager' })
  @IsString()
  roleSlug!: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsUUID()
  siteId?: string;
}

export class UpdateUserDto {
  @ApiProperty({ enum: UserStatus, required: false })
  @IsOptional()
  @IsEnum(UserStatus)
  status?: UserStatus;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  roleSlug?: string;

  @ApiProperty({ required: false, nullable: true })
  @IsOptional()
  @IsString()
  siteId?: string | null;
}

export class CreateRoleDto {
  @ApiProperty({ example: 'Gate 1 Security Operator' })
  @IsString()
  @MinLength(2)
  name!: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({ enum: PermissionAction, isArray: true })
  @IsArray()
  @IsEnum(PermissionAction, { each: true })
  actions!: PermissionAction[];
}

export class UpdateRoleDto {
  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  @MinLength(2)
  name?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({ enum: PermissionAction, isArray: true, required: false })
  @IsOptional()
  @IsArray()
  @IsEnum(PermissionAction, { each: true })
  actions?: PermissionAction[];
}

export class CreateSupportTicketDto {
  @ApiProperty({ example: 'Camera RTSP feed dropping on Gate 2' })
  @IsString()
  @MinLength(3)
  subject!: string;

  @ApiProperty({ example: 'Stream disconnects every 30 minutes.' })
  @IsString()
  @MinLength(5)
  description!: string;

  @ApiProperty({ enum: ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'], default: 'MEDIUM' })
  @IsOptional()
  @IsString()
  priority?: string;
}

export class UpsertBrandingDto {
  @ApiProperty({ example: 'Apex Manufacturing Pvt Ltd' })
  @IsString()
  @MinLength(2)
  brandDisplayName!: string;

  @ApiProperty({ required: false, example: 'APEX' })
  @IsOptional()
  @IsString()
  brandShortName?: string;

  @ApiProperty({ required: false, description: 'Base64 PNG/JPEG/WebP data URL (SVG blocked)' })
  @IsOptional()
  @IsString()
  logoDataUrl?: string;

  @ApiProperty({ required: false, description: 'Base64 PNG/ICO/WebP favicon data URL (SVG blocked)' })
  @IsOptional()
  @IsString()
  faviconDataUrl?: string;

  @ApiProperty({ required: false, example: '#1E3A8A' })
  @IsOptional()
  @IsString()
  primaryColor?: string;

  @ApiProperty({ required: false, example: '#2563EB' })
  @IsOptional()
  @IsString()
  accentColor?: string;
}
