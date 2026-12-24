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
