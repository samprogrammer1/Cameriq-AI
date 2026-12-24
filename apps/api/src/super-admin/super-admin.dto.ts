import { ApiProperty } from '@nestjs/swagger';
import { PermissionAction } from '@prisma/client';
import {
  IsArray,
  IsBoolean,
  IsEmail,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Min,
  MinLength,
} from 'class-validator';

export class SuperAdminLoginDto {
  @ApiProperty({ example: 'superadmin@cameriq.ai' })
  @IsEmail()
  email!: string;

  @ApiProperty({ example: 'SuperAdmin@123!' })
  @IsString()
  @MinLength(6)
  password!: string;
}

export class ProvisionOrganizationDto {
  @ApiProperty({ example: 'Sunrise Logistics Pvt Ltd' })
  @IsString()
  @MinLength(2)
  organizationName!: string;

  @ApiProperty({ example: 'logistics', default: 'general' })
  @IsOptional()
  @IsString()
  industryType?: string;

  @ApiProperty({ example: 'Rahul Sharma' })
  @IsString()
  @MinLength(2)
  ownerFullName!: string;

  @ApiProperty({ example: 'rahul@sunriselogistics.com' })
  @IsEmail()
  ownerEmail!: string;

  @ApiProperty({ minLength: 8 })
  @IsString()
  @MinLength(8)
  ownerPassword!: string;

  @ApiProperty({ example: 'enterprise', default: 'standard' })
  @IsOptional()
  @IsString()
  planCode?: string;

  @ApiProperty({ example: 50, default: 25 })
  @IsOptional()
  @IsInt()
  @Min(1)
  maxCameras?: number;

  @ApiProperty({ example: 25, default: 20 })
  @IsOptional()
  @IsInt()
  @Min(1)
  maxUsers?: number;

  @ApiProperty({ example: 6, default: 4 })
  @IsOptional()
  @IsInt()
  @Min(1)
  maxAiModelsPerCam?: number;

  @ApiProperty({ example: 500, default: 100 })
  @IsOptional()
  @IsInt()
  @Min(10)
  storageGbLimit?: number;

  @ApiProperty({
    enum: PermissionAction,
    isArray: true,
    required: false,
    description: 'Specific permissions requested by this client organization',
  })
  @IsOptional()
  @IsArray()
  @IsEnum(PermissionAction, { each: true })
  allowedActions?: PermissionAction[];

  @ApiProperty({
    type: [String],
    required: false,
    description: 'Specific AI model slugs enabled for this organization',
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  allowedModelSlugs?: string[];

  @ApiProperty({
    type: [String],
    required: false,
    description: 'Specific dashboard page keys enabled for this organization',
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  allowedPages?: string[];
}

export class UpdateOrgEntitlementsDto {
  @ApiProperty({ required: false, example: 'enterprise' })
  @IsOptional()
  @IsString()
  planCode?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsInt()
  @Min(1)
  maxCameras?: number;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsInt()
  @Min(1)
  maxUsers?: number;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsInt()
  @Min(1)
  maxAiModelsPerCam?: number;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsInt()
  @Min(10)
  storageGbLimit?: number;

  @ApiProperty({ required: false, example: 'active' })
  @IsOptional()
  @IsString()
  status?: string;

  @ApiProperty({ enum: PermissionAction, isArray: true, required: false })
  @IsOptional()
  @IsArray()
  @IsEnum(PermissionAction, { each: true })
  allowedActions?: PermissionAction[];

  @ApiProperty({ type: [String], required: false })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  allowedModelSlugs?: string[];

  @ApiProperty({ type: [String], required: false })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  allowedPages?: string[];
}

export class CreatePlanDto {
  @ApiProperty({ example: 'pro-factory' })
  @IsString()
  @MinLength(2)
  code!: string;

  @ApiProperty({ example: 'Pro Factory' })
  @IsString()
  @MinLength(2)
  name!: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  tagline?: string;

  @ApiProperty({ example: 14999 })
  @IsInt()
  @Min(0)
  monthlyPrice!: number;

  @ApiProperty({ example: 149990 })
  @IsInt()
  @Min(0)
  yearlyPrice!: number;

  @ApiProperty({ example: 'INR', default: 'INR' })
  @IsOptional()
  @IsString()
  currency?: string;

  @ApiProperty({ example: 35 })
  @IsInt()
  @Min(1)
  maxCameras!: number;

  @ApiProperty({ example: 30 })
  @IsInt()
  @Min(1)
  maxUsers!: number;

  @ApiProperty({ example: 4, default: 4 })
  @IsOptional()
  @IsInt()
  @Min(1)
  maxAiModelsPerCam?: number;

  @ApiProperty({ example: 500 })
  @IsInt()
  @Min(10)
  storageGbLimit!: number;

  @ApiProperty({ type: [String], required: false })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  allowedModelSlugs?: string[];

  @ApiProperty({ type: [String], required: false })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  allowedActions?: string[];

  @ApiProperty({ type: [String], required: false })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  features?: string[];

  @ApiProperty({ required: false, default: false })
  @IsOptional()
  @IsBoolean()
  isPopular?: boolean;

  @ApiProperty({ required: false, default: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @ApiProperty({ required: false, default: 0 })
  @IsOptional()
  @IsInt()
  sortOrder?: number;
}

export class UpdatePlanDto {
  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  name?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  tagline?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsInt()
  @Min(0)
  monthlyPrice?: number;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsInt()
  @Min(0)
  yearlyPrice?: number;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  currency?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsInt()
  @Min(1)
  maxCameras?: number;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsInt()
  @Min(1)
  maxUsers?: number;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsInt()
  @Min(1)
  maxAiModelsPerCam?: number;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsInt()
  @Min(10)
  storageGbLimit?: number;

  @ApiProperty({ type: [String], required: false })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  allowedModelSlugs?: string[];

  @ApiProperty({ type: [String], required: false })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  allowedActions?: string[];

  @ApiProperty({ type: [String], required: false })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  features?: string[];

  @ApiProperty({ required: false })
  @IsOptional()
  @IsBoolean()
  isPopular?: boolean;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsInt()
  sortOrder?: number;
}

export class UpdateInquiryDto {
  @ApiProperty({ example: 'CONTACTED', required: false })
  @IsOptional()
  @IsString()
  status?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  notes?: string;
}
