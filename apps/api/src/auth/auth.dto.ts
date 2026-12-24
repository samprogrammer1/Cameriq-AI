import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsOptional, IsString, MinLength } from 'class-validator';

export class RegisterOrgDto {
  @ApiProperty({ example: 'Acme Manufacturing' })
  @IsString()
  @MinLength(2)
  organizationName!: string;

  @ApiProperty({ example: 'manufacturing', required: false })
  @IsOptional()
  @IsString()
  industryType?: string;

  @ApiProperty({ example: 'Jane Doe' })
  @IsString()
  @MinLength(2)
  fullName!: string;

  @ApiProperty({ example: 'jane@acme.com' })
  @IsEmail()
  email!: string;

  @ApiProperty({ minLength: 8 })
  @IsString()
  @MinLength(8)
  password!: string;
}

export class LoginDto {
  @ApiProperty({ example: 'jane@acme.com' })
  @IsEmail()
  email!: string;

  @ApiProperty({ example: 'StrongPass123!' })
  @IsString()
  @MinLength(1)
  password!: string;

  @ApiProperty({ required: false, description: 'Optional organization slug when email belongs to multiple orgs' })
  @IsOptional()
  @IsString()
  organizationSlug?: string;
}

export class RefreshTokenDto {
  @ApiProperty()
  @IsString()
  refreshToken!: string;
}
