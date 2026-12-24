import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  CreatePlanDto,
  ProvisionOrganizationDto,
  SuperAdminLoginDto,
  UpdateInquiryDto,
  UpdateOrgEntitlementsDto,
  UpdatePlanDto,
} from './super-admin.dto';
import { SuperAdminGuard } from './super-admin.guard';
import { SuperAdminService } from './super-admin.service';

@ApiTags('Super Admin (Provider Console)')
@Controller('super-admin')
export class SuperAdminController {
  constructor(
    private readonly superAdminService: SuperAdminService,
    private readonly configService: ConfigService,
    private readonly jwtService: JwtService,
  ) {}

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Authenticate Super Admin Owner and issue JWT' })
  async login(@Body() dto: SuperAdminLoginDto) {
    const expectedEmail = this.configService.get<string>('SUPER_ADMIN_EMAIL', 'superadmin@cameriq.ai');
    const expectedPass = this.configService.get<string>('SUPER_ADMIN_PASSWORD', 'SuperAdmin@123!');

    if (dto.email.toLowerCase() !== expectedEmail.toLowerCase() || dto.password !== expectedPass) {
      throw new UnauthorizedException('Invalid Super Admin credentials');
    }

    const accessToken = await this.jwtService.signAsync(
      { sub: 'super-admin-owner', email: expectedEmail, isSuperAdmin: true },
      {
        secret: this.configService.get<string>('JWT_ACCESS_SECRET', 'dev_access_secret_change_in_prod'),
        expiresIn: '4h',
      },
    );

    return { accessToken, email: expectedEmail };
  }

  @Get('inquiries')
  @UseGuards(SuperAdminGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'List landing page demo & onboarding inquiries' })
  listInquiries() {
    return this.superAdminService.listInquiries();
  }

  @Patch('inquiries/:id')
  @UseGuards(SuperAdminGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update inquiry status or notes' })
  updateInquiry(@Param('id') id: string, @Body() dto: UpdateInquiryDto) {
    return this.superAdminService.updateInquiry(id, dto);
  }

  @Get('plans')
  @UseGuards(SuperAdminGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'List all subscription packages and pricing' })
  listPlans() {
    return this.superAdminService.listPlans();
  }

  @Post('plans')
  @UseGuards(SuperAdminGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Create a new subscription package' })
  createPlan(@Body() dto: CreatePlanDto) {
    return this.superAdminService.createPlan(dto);
  }

  @Patch('plans/:planId')
  @UseGuards(SuperAdminGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update a subscription package' })
  updatePlan(@Param('planId') planId: string, @Body() dto: UpdatePlanDto) {
    return this.superAdminService.updatePlan(planId, dto);
  }

  @Delete('plans/:planId')
  @UseGuards(SuperAdminGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Delete a subscription package' })
  deletePlan(@Param('planId') planId: string) {
    return this.superAdminService.deletePlan(planId);
  }

  @Get('organizations')
  @UseGuards(SuperAdminGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'List all customer organizations and usage' })
  listOrganizations() {
    return this.superAdminService.listOrganizations();
  }

  @Post('organizations')
  @UseGuards(SuperAdminGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Provision a new client organization with requested permissions & limits' })
  provisionOrganization(@Body() dto: ProvisionOrganizationDto) {
    return this.superAdminService.provisionOrganization(dto);
  }

  @Patch('organizations/:orgId/entitlements')
  @UseGuards(SuperAdminGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update package, camera/user limits, AI models, or permissions' })
  updateEntitlements(@Param('orgId') orgId: string, @Body() dto: UpdateOrgEntitlementsDto) {
    return this.superAdminService.updateEntitlements(orgId, dto);
  }
}
