import { Body, Controller, Get, Header, Post, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiProperty, ApiTags } from '@nestjs/swagger';
import { IsEmail, IsOptional, IsString, MinLength } from 'class-validator';
import { JwtUserPayload } from '@cameriq/shared-types';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { PrismaService } from '../prisma/prisma.service';

class CreateInquiryDto {
  @ApiProperty({ example: 'Rahul Sharma' })
  @IsString()
  @MinLength(2)
  fullName!: string;

  @ApiProperty({ example: 'rahul@company.com' })
  @IsEmail()
  email!: string;

  @ApiProperty({ example: '25 cameras, Fire Detection + YellowGuard AI' })
  @IsString()
  @MinLength(5)
  message!: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  planCode?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  companyName?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  phone?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  industry?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  sitesCount?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  camerasCount?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  modulesOfInterest?: string[];
}

@ApiTags('Billing & Observability')
@Controller()
export class BillingController {
  constructor(private readonly prisma: PrismaService) {}

  @Post('billing/inquiries')
  @ApiOperation({ summary: 'Public endpoint: submit a demo or onboarding inquiry from landing page' })
  createInquiry(@Body() dto: CreateInquiryDto) {
    const extras = [
      dto.companyName ? `Company: ${dto.companyName.trim()}` : null,
      dto.phone ? `Phone: ${dto.phone.trim()}` : null,
      dto.industry ? `Industry: ${dto.industry.trim()}` : null,
      dto.sitesCount ? `Sites: ${dto.sitesCount.trim()}` : null,
      dto.camerasCount ? `Cameras: ${dto.camerasCount.trim()}` : null,
      dto.modulesOfInterest?.length ? `Modules: ${dto.modulesOfInterest.join(', ')}` : null,
    ]
      .filter(Boolean)
      .join(' | ');
    const fullMessage = extras ? `${extras}\n\n${dto.message.trim()}` : dto.message.trim();

    return this.prisma.demoInquiry.create({
      data: {
        fullName: dto.fullName.trim(),
        email: dto.email.trim().toLowerCase(),
        message: fullMessage,
        planCode: dto.planCode,
      },
    });
  }

  @Get('billing/plans')
  @ApiOperation({ summary: 'Public endpoint: list active subscription packages, pricing, camera limits, and AI models' })
  async getPublicPlans() {
    const [plans, models] = await Promise.all([
      this.prisma.subscriptionPlan.findMany({
        where: { isActive: true },
        orderBy: { sortOrder: 'asc' },
      }),
      this.prisma.aiModel.findMany({
        where: { isActive: true },
        select: { id: true, slug: true, name: true, category: true, description: true },
      }),
    ]);

    const modelBySlug = new Map(models.map((m) => [m.slug, m]));
    return plans.map((plan) => ({
      ...plan,
      models: plan.allowedModelSlugs
        .map((slug) => modelBySlug.get(slug))
        .filter((m): m is NonNullable<typeof m> => Boolean(m)),
    }));
  }

  @Get('billing/subscription')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get current organization subscription plan and usage limits' })
  async getSubscription(@Req() req: { user: JwtUserPayload }) {
    const [subscription, activeCameras, totalEvents] = await Promise.all([
      this.prisma.subscription.findFirst({
        where: { organizationId: req.user.organizationId },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.camera.count({
        where: { organizationId: req.user.organizationId, deletedAt: null },
      }),
      this.prisma.detectionEvent.count({
        where: { organizationId: req.user.organizationId },
      }),
    ]);

    return {
      subscription,
      usage: {
        activeCameras,
        totalEvents,
      },
    };
  }

  @Get('metrics')
  @Header('Content-Type', 'text/plain; version=0.0.4')
  @ApiOperation({ summary: 'Prometheus metrics endpoint' })
  async prometheusMetrics(): Promise<string> {
    const [orgs, cameras, events] = await Promise.all([
      this.prisma.organization.count({ where: { deletedAt: null } }),
      this.prisma.camera.count({ where: { deletedAt: null } }),
      this.prisma.detectionEvent.count(),
    ]);

    return [
      '# HELP cameriq_organizations_total Total active organizations',
      '# TYPE cameriq_organizations_total gauge',
      `cameriq_organizations_total ${orgs}`,
      '# HELP cameriq_cameras_total Total registered cameras',
      '# TYPE cameriq_cameras_total gauge',
      `cameriq_cameras_total ${cameras}`,
      '# HELP cameriq_detection_events_total Total persisted detection events',
      '# TYPE cameriq_detection_events_total counter',
      `cameriq_detection_events_total ${events}`,
    ].join('\n');
  }
}
