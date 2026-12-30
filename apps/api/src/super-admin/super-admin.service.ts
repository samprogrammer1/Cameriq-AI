import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PermissionAction, PermissionResource } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateInvoiceDto,
  CreatePlanDto,
  ProvisionOrganizationDto,
  UpdateInquiryDto,
  UpdateOrgEntitlementsDto,
  UpdatePlanDto,
  UpdateTicketStatusDto,
} from './super-admin.dto';

@Injectable()
export class SuperAdminService {
  constructor(private readonly prisma: PrismaService) {}

  private get prismaAny(): Record<string, any> {
    return this.prisma as unknown as Record<string, any>;
  }

  async getOverview() {
    const now = new Date();
    const last24h = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const next30d = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

    const [orgs, cameras, subs, plans, totalEvents, events24h, critical24h, recentActivity] =
      await Promise.all([
        this.prisma.organization.findMany({
          where: { deletedAt: null },
          select: { id: true, name: true, createdAt: true },
        }),
        this.prisma.camera.findMany({
          where: { deletedAt: null },
          select: { id: true, streamStatus: true, aiStatus: true },
        }),
        this.prisma.subscription.findMany({
          orderBy: { createdAt: 'desc' },
          select: {
            id: true,
            organizationId: true,
            planCode: true,
            status: true,
            currentPeriodEnd: true,
          },
        }),
        this.prisma.subscriptionPlan.findMany({
          select: { code: true, monthlyPrice: true, currency: true },
        }),
        this.prisma.detectionEvent.count(),
        this.prisma.detectionEvent.count({ where: { occurredAt: { gte: last24h } } }),
        this.prisma.detectionEvent.count({
          where: { occurredAt: { gte: last24h }, severity: 'CRITICAL' },
        }),
        this.prisma.auditLog.findMany({
          orderBy: { createdAt: 'desc' },
          take: 15,
          include: { organization: { select: { name: true, slug: true } } },
        }),
      ]);

    const planPriceMap = new Map(plans.map((p) => [p.code, p.monthlyPrice]));
    const activeSubs = subs.filter((s) => s.status === 'active' || s.status === 'trialing');
    const mrr = activeSubs.reduce((sum, s) => sum + (planPriceMap.get(s.planCode) ?? 0), 0);
    const upcomingRenewals = activeSubs.filter(
      (s) => s.currentPeriodEnd && s.currentPeriodEnd <= next30d && s.currentPeriodEnd >= now,
    ).length;

    const statusRows = (await this.prisma.$queryRawUnsafe(
      `SELECT account_status::text as status, COUNT(*)::int as cnt FROM organizations WHERE deleted_at IS NULL GROUP BY account_status`,
    ).catch(() => [])) as Array<{ status: string; cnt: number }>;

    const statusCounts: Record<string, number> = {};
    for (const r of statusRows) statusCounts[r.status] = Number(r.cnt);

    const checkHttp = async (url: string): Promise<'healthy' | 'down'> => {
      try {
        const res = await fetch(url, { signal: AbortSignal.timeout(1500) });
        return res.ok ? 'healthy' : 'down';
      } catch {
        return 'down';
      }
    };

    const [mediamtx, aiEngine, qdrant] = await Promise.all([
      checkHttp(`${process.env.MEDIAMTX_API_URL ?? 'http://localhost:9997'}/v3/paths/list`),
      checkHttp(`${process.env.AI_ENGINE_URL ?? 'http://localhost:8000'}/health/ready`),
      checkHttp(`${process.env.QDRANT_URL ?? 'http://localhost:6333'}/collections`),
    ]);

    return {
      organizations: {
        total: orgs.length,
        active: statusCounts.ACTIVE ?? orgs.length,
        trial: statusCounts.TRIAL ?? 0,
        suspended: statusCounts.SUSPENDED ?? 0,
        draft: statusCounts.DRAFT ?? 0,
        expired: statusCounts.EXPIRED ?? 0,
        pendingPayment: statusCounts.PENDING_PAYMENT ?? 0,
      },
      cameras: {
        total: cameras.length,
        online: cameras.filter((c) => c.streamStatus === 'ONLINE').length,
        offline: cameras.filter((c) => c.streamStatus !== 'ONLINE').length,
        activeStreams: cameras.filter((c) => c.aiStatus === 'ACTIVE').length,
      },
      subscriptions: {
        active: activeSubs.length,
        mrr,
        currency: plans[0]?.currency ?? 'INR',
        upcomingRenewals,
      },
      events: {
        total: totalEvents,
        last24h: events24h,
        critical24h,
      },
      infrastructure: {
        database: 'healthy',
        mediamtx,
        aiEngine,
        qdrant,
      },
      recentActivity,
    };
  }

  async updateOrganizationStatus(orgId: string, accountStatus: string) {
    const org = await this.prisma.organization.findFirst({ where: { id: orgId, deletedAt: null } });
    if (!org) throw new NotFoundException('Organization not found');
    await this.prisma.$executeRawUnsafe(
      `UPDATE organizations SET account_status = $1::"OrganizationAccountStatus", updated_at = NOW() WHERE id = $2`,
      accountStatus,
      orgId,
    );
    return { id: orgId, accountStatus };
  }

  listCameraHealth() {
    return this.prisma.camera.findMany({
      where: { deletedAt: null },
      include: {
        organization: { select: { id: true, name: true, slug: true } },
        site: { select: { id: true, name: true } },
      },
      orderBy: { updatedAt: 'desc' },
    });
  }

  listAuditLogs(limit = 50) {
    return this.prisma.auditLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: limit,
      include: { organization: { select: { id: true, name: true, slug: true } } },
    });
  }

  listAiRegistry() {
    return this.prisma.aiModel.findMany({
      include: {
        versions: { orderBy: { releasedAt: 'desc' }, take: 3 },
        _count: { select: { aiConfigs: true, events: true, orgEntitlements: true } },
      },
      orderBy: { name: 'asc' },
    });
  }

  async listInvoices() {
    if (this.prismaAny.invoice?.findMany) {
      return this.prismaAny.invoice.findMany({
        include: { organization: { select: { id: true, name: true, slug: true } } },
        orderBy: { createdAt: 'desc' },
      });
    }
    return this.prisma.$queryRawUnsafe(
      `SELECT i.*, o.name as org_name FROM invoices i JOIN organizations o ON o.id = i.organization_id ORDER BY i.created_at DESC`,
    );
  }

  async createInvoice(dto: CreateInvoiceDto) {
    const org = await this.prisma.organization.findFirst({
      where: { id: dto.organizationId, deletedAt: null },
    });
    if (!org) throw new NotFoundException('Organization not found');
    const invoiceNumber = `INV-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
    if (this.prismaAny.invoice?.create) {
      return this.prismaAny.invoice.create({
        data: {
          organizationId: dto.organizationId,
          invoiceNumber,
          amount: dto.amount,
          currency: dto.currency ?? 'INR',
          status: dto.status ?? 'PENDING',
          notes: dto.notes,
        },
      });
    }
    await this.prisma.$executeRawUnsafe(
      `INSERT INTO invoices (id, organization_id, invoice_number, amount, currency, status, notes, created_at) VALUES (gen_random_uuid(), $1, $2, $3, $4, $5::"InvoiceStatus", $6, NOW())`,
      dto.organizationId,
      invoiceNumber,
      dto.amount,
      dto.currency ?? 'INR',
      dto.status ?? 'PENDING',
      dto.notes ?? null,
    );
    return { invoiceNumber, organizationId: dto.organizationId, amount: dto.amount };
  }

  async listTickets() {
    if (this.prismaAny.supportTicket?.findMany) {
      return this.prismaAny.supportTicket.findMany({
        include: { organization: { select: { id: true, name: true, slug: true } } },
        orderBy: { createdAt: 'desc' },
      });
    }
    return this.prisma.$queryRawUnsafe(
      `SELECT t.*, o.name as org_name FROM support_tickets t JOIN organizations o ON o.id = t.organization_id ORDER BY t.created_at DESC`,
    );
  }

  async getOrgBranding(orgId: string) {
    const org = await this.prisma.organization.findFirst({
      where: { id: orgId, deletedAt: null },
      select: { id: true, name: true },
    });
    if (!org) throw new NotFoundException('Organization not found');
    const rows = (await this.prisma.$queryRawUnsafe(
      `SELECT id, organization_id as "organizationId", brand_display_name as "brandDisplayName", brand_short_name as "brandShortName", logo_asset_id as "logoAssetId", logo_data_url as "logoDataUrl", favicon_asset_id as "faviconAssetId", favicon_data_url as "faviconDataUrl", primary_color as "primaryColor", accent_color as "accentColor", updated_at as "updatedAt" FROM organization_branding WHERE organization_id = $1 LIMIT 1`,
      orgId,
    ).catch(() => [])) as Array<Record<string, unknown>>;
    if (rows.length > 0) return rows[0];
    return {
      organizationId: org.id,
      brandDisplayName: org.name,
      brandShortName: org.name.slice(0, 14),
      logoDataUrl: null,
      faviconDataUrl: null,
      primaryColor: '#1E3A8A',
      accentColor: '#2563EB',
    };
  }

  private validateBrandImage(dataUrl: unknown, label: string) {
    if (typeof dataUrl !== 'string' || !dataUrl) return;
    if (/svg/i.test(dataUrl.slice(0, 64)) || dataUrl.toLowerCase().includes('<svg')) {
      throw new BadRequestException(`${label}: SVG uploads are not permitted for security reasons.`);
    }
    const match = /^data:image\/(png|jpeg|jpg|webp|x-icon|vnd\.microsoft\.icon);base64,([A-Za-z0-9+/=]+)$/.exec(
      dataUrl,
    );
    if (!match) {
      throw new BadRequestException(`${label}: Only PNG, JPEG, WebP, or ICO images are supported.`);
    }
    if (match[2].length > 1_400_000) {
      throw new BadRequestException(`${label}: File size exceeds 1 MB limit.`);
    }
  }

  async upsertOrgBranding(orgId: string, body: Record<string, unknown>) {
    const org = await this.prisma.organization.findFirst({
      where: { id: orgId, deletedAt: null },
      select: { id: true, name: true },
    });
    if (!org) throw new NotFoundException('Organization not found');

    const brandDisplayName =
      typeof body.brandDisplayName === 'string' && body.brandDisplayName.trim().length >= 2
        ? body.brandDisplayName.trim()
        : org.name;
    const brandShortName =
      typeof body.brandShortName === 'string' && body.brandShortName.trim()
        ? body.brandShortName.trim()
        : brandDisplayName.slice(0, 14);
    this.validateBrandImage(body.logoDataUrl, 'Main Logo');
    this.validateBrandImage(body.faviconDataUrl, 'Favicon');
    const logoDataUrl = typeof body.logoDataUrl === 'string' ? body.logoDataUrl : null;
    const faviconDataUrl = typeof body.faviconDataUrl === 'string' ? body.faviconDataUrl : null;
    const primaryColor =
      typeof body.primaryColor === 'string' && /^#[0-9A-Fa-f]{6}$/.test(body.primaryColor)
        ? body.primaryColor
        : '#1E3A8A';
    const accentColor =
      typeof body.accentColor === 'string' && /^#[0-9A-Fa-f]{6}$/.test(body.accentColor)
        ? body.accentColor
        : '#2563EB';

    await this.prisma.$executeRawUnsafe(
      `INSERT INTO organization_branding (id, organization_id, brand_display_name, brand_short_name, logo_asset_id, logo_data_url, favicon_asset_id, favicon_data_url, primary_color, accent_color, updated_by, created_at, updated_at)
       VALUES (gen_random_uuid(), $1, $2, $3, $4, $5, $6, $7, $8, $9, 'super-admin-owner', NOW(), NOW())
       ON CONFLICT (organization_id) DO UPDATE SET
         brand_display_name = EXCLUDED.brand_display_name,
         brand_short_name = EXCLUDED.brand_short_name,
         logo_asset_id = COALESCE(EXCLUDED.logo_asset_id, organization_branding.logo_asset_id),
         logo_data_url = COALESCE(EXCLUDED.logo_data_url, organization_branding.logo_data_url),
         favicon_asset_id = COALESCE(EXCLUDED.favicon_asset_id, organization_branding.favicon_asset_id),
         favicon_data_url = COALESCE(EXCLUDED.favicon_data_url, organization_branding.favicon_data_url),
         primary_color = EXCLUDED.primary_color,
         accent_color = EXCLUDED.accent_color,
         updated_by = 'super-admin-owner',
         updated_at = NOW()`,
      orgId,
      brandDisplayName,
      brandShortName,
      logoDataUrl ? `asset-logo-${orgId.slice(0, 8)}` : null,
      logoDataUrl,
      faviconDataUrl ? `asset-fav-${orgId.slice(0, 8)}` : null,
      faviconDataUrl,
      primaryColor,
      accentColor,
    );

    await this.prisma.auditLog.create({
      data: {
        organizationId: orgId,
        action: 'SUPER_ADMIN_BRANDING_UPDATED',
        resourceType: 'ORGANIZATION_BRANDING',
        resourceId: orgId,
        metadata: { brandDisplayName, primaryColor, accentColor },
      },
    });

    return this.getOrgBranding(orgId);
  }

  async updateTicketStatus(ticketId: string, dto: UpdateTicketStatusDto) {
    if (this.prismaAny.supportTicket?.update) {
      return this.prismaAny.supportTicket.update({
        where: { id: ticketId },
        data: { status: dto.status, ...(dto.assignedTo ? { assignedTo: dto.assignedTo } : {}) },
      });
    }
    await this.prisma.$executeRawUnsafe(
      `UPDATE support_tickets SET status = $1::"TicketStatus", assigned_to = COALESCE($2, assigned_to), updated_at = NOW() WHERE id = $3`,
      dto.status,
      dto.assignedTo ?? null,
      ticketId,
    );
    return { id: ticketId, status: dto.status };
  }

  listInquiries() {
    return this.prisma.demoInquiry.findMany({
      orderBy: { createdAt: 'desc' },
    });
  }

  async updateInquiry(id: string, dto: UpdateInquiryDto) {
    const existing = await this.prisma.demoInquiry.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Inquiry not found');
    return this.prisma.demoInquiry.update({
      where: { id },
      data: {
        ...(dto.status !== undefined ? { status: dto.status } : {}),
        ...(dto.notes !== undefined ? { notes: dto.notes } : {}),
      },
    });
  }

  listPlans() {
    return this.prisma.subscriptionPlan.findMany({
      orderBy: { sortOrder: 'asc' },
    });
  }

  async createPlan(dto: CreatePlanDto) {
    const code = dto.code.toLowerCase().trim();
    const existing = await this.prisma.subscriptionPlan.findUnique({ where: { code } });
    if (existing) {
      throw new ConflictException(`Plan with code '${code}' already exists`);
    }
    return this.prisma.subscriptionPlan.create({
      data: {
        code,
        name: dto.name,
        tagline: dto.tagline,
        monthlyPrice: dto.monthlyPrice,
        yearlyPrice: dto.yearlyPrice,
        currency: dto.currency ?? 'INR',
        maxCameras: dto.maxCameras,
        maxUsers: dto.maxUsers,
        maxAiModelsPerCam: dto.maxAiModelsPerCam ?? 4,
        storageGbLimit: dto.storageGbLimit,
        allowedModelSlugs: dto.allowedModelSlugs ?? [],
        allowedActions: dto.allowedActions ?? Object.values(PermissionAction),
        features: dto.features ?? [],
        isPopular: dto.isPopular ?? false,
        isActive: dto.isActive ?? true,
        sortOrder: dto.sortOrder ?? 0,
      },
    });
  }

  async updatePlan(planId: string, dto: UpdatePlanDto) {
    const plan = await this.prisma.subscriptionPlan.findUnique({ where: { id: planId } });
    if (!plan) throw new NotFoundException('Subscription plan not found');
    return this.prisma.subscriptionPlan.update({
      where: { id: planId },
      data: {
        ...(dto.name !== undefined ? { name: dto.name } : {}),
        ...(dto.tagline !== undefined ? { tagline: dto.tagline } : {}),
        ...(dto.monthlyPrice !== undefined ? { monthlyPrice: dto.monthlyPrice } : {}),
        ...(dto.yearlyPrice !== undefined ? { yearlyPrice: dto.yearlyPrice } : {}),
        ...(dto.currency !== undefined ? { currency: dto.currency } : {}),
        ...(dto.maxCameras !== undefined ? { maxCameras: dto.maxCameras } : {}),
        ...(dto.maxUsers !== undefined ? { maxUsers: dto.maxUsers } : {}),
        ...(dto.maxAiModelsPerCam !== undefined ? { maxAiModelsPerCam: dto.maxAiModelsPerCam } : {}),
        ...(dto.storageGbLimit !== undefined ? { storageGbLimit: dto.storageGbLimit } : {}),
        ...(dto.allowedModelSlugs !== undefined ? { allowedModelSlugs: dto.allowedModelSlugs } : {}),
        ...(dto.allowedActions !== undefined ? { allowedActions: dto.allowedActions } : {}),
        ...(dto.features !== undefined ? { features: dto.features } : {}),
        ...(dto.isPopular !== undefined ? { isPopular: dto.isPopular } : {}),
        ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
        ...(dto.sortOrder !== undefined ? { sortOrder: dto.sortOrder } : {}),
      },
    });
  }

  async deletePlan(planId: string) {
    const plan = await this.prisma.subscriptionPlan.findUnique({ where: { id: planId } });
    if (!plan) throw new NotFoundException('Subscription plan not found');
    return this.prisma.subscriptionPlan.delete({ where: { id: planId } });
  }

  listOrganizations() {
    return this.prisma.organization.findMany({
      where: { deletedAt: null },
      include: {
        subscriptions: { orderBy: { createdAt: 'desc' }, take: 1 },
        modelEntitlements: { include: { model: { select: { slug: true, name: true } } } },
        actionEntitlements: true,
        _count: { select: { users: true, cameras: true, events: true, sites: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async provisionOrganization(dto: ProvisionOrganizationDto) {
    const duplicateOrg = await this.prisma.organization.findFirst({
      where: { name: { equals: dto.organizationName.trim(), mode: 'insensitive' }, deletedAt: null },
    });
    if (duplicateOrg) {
      throw new ConflictException(`Organization '${dto.organizationName}' already exists`);
    }

    const baseSlug = dto.organizationName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
    const slug = `${baseSlug || 'client'}-${Math.random().toString(36).slice(2, 6)}`;
    const workspaceCode =
      dto.workspaceCode?.trim() ||
      `WS-${(baseSlug || 'ORG').slice(0, 6).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
    const passwordHash = await bcrypt.hash(dto.ownerPassword, 12);

    const plan = dto.planCode
      ? await this.prisma.subscriptionPlan.findUnique({ where: { code: dto.planCode } })
      : null;

    const actions: PermissionAction[] =
      dto.allowedActions && dto.allowedActions.length > 0
        ? dto.allowedActions
        : plan && plan.allowedActions.length > 0
          ? (plan.allowedActions as PermissionAction[])
          : Object.values(PermissionAction);

    const modelSlugs =
      dto.allowedModelSlugs !== undefined
        ? dto.allowedModelSlugs
        : plan
          ? plan.allowedModelSlugs
          : undefined;

    const [permissions, allModels] = await Promise.all([
      this.prisma.permission.findMany({ where: { action: { in: actions } } }),
      this.prisma.aiModel.findMany({ where: { isActive: true } }),
    ]);

    const allowedActionSet = new Set(actions);
    const allowedModelSet =
      modelSlugs !== undefined ? new Set(modelSlugs) : new Set(allModels.map((m) => m.slug));

    return this.prisma.$transaction(async (tx) => {
      const org = await tx.organization.create({
        data: {
          name: dto.organizationName,
          slug,
          industryType: dto.industryType ?? 'general',
          ...(dto.allowedPages ? { allowedPages: dto.allowedPages } : {}),
        },
      });

      const accountStatus = dto.accountStatus ?? 'ACTIVE';
      await tx.$executeRawUnsafe(
        `UPDATE organizations SET workspace_code = $1, account_status = $2::"OrganizationAccountStatus", branding_json = $3::jsonb WHERE id = $4`,
        workspaceCode,
        accountStatus,
        JSON.stringify(dto.brandingJson ?? {}),
        org.id,
      );

      const site = await tx.site.create({
        data: { organizationId: org.id, name: 'Main Site', timezone: 'UTC' },
      });

      const clientRole = await tx.role.create({
        data: {
          organizationId: org.id,
          name: 'Client Organization Admin',
          slug: 'client_org_admin',
          isSystem: false,
          description: 'Provisioned by Super Admin with client-requested permissions',
        },
      });

      if (permissions.length > 0) {
        await tx.rolePermission.createMany({
          data: permissions.map((perm) => ({
            roleId: clientRole.id,
            permissionId: perm.id,
            scopeLevel: PermissionResource.ORG,
          })),
        });
      }

      await tx.organizationActionEntitlement.createMany({
        data: Object.values(PermissionAction).map((action) => ({
          organizationId: org.id,
          action,
          enabled: allowedActionSet.has(action),
        })),
      });

      if (allModels.length > 0) {
        await tx.organizationModelEntitlement.createMany({
          data: allModels.map((model) => ({
            organizationId: org.id,
            modelId: model.id,
            enabled: allowedModelSet.has(model.slug),
          })),
        });
      }

      const owner = await tx.user.create({
        data: {
          organizationId: org.id,
          email: dto.ownerEmail.toLowerCase(),
          fullName: dto.ownerFullName,
          passwordHash,
        },
        select: { id: true, email: true, fullName: true },
      });

      await tx.userRole.create({
        data: { userId: owner.id, roleId: clientRole.id },
      });

      const subscription = await tx.subscription.create({
        data: {
          organizationId: org.id,
          planCode: dto.planCode ?? 'standard',
          status: accountStatus === 'TRIAL' ? 'trialing' : accountStatus === 'ACTIVE' ? 'active' : accountStatus.toLowerCase(),
          maxCameras: dto.maxCameras ?? 25,
          maxUsers: dto.maxUsers ?? 20,
          maxAiModelsPerCam: dto.maxAiModelsPerCam ?? 4,
          storageGbLimit: dto.storageGbLimit ?? 100,
        },
      });

      const trialEndsAt =
        accountStatus === 'TRIAL'
          ? new Date(Date.now() + (dto.trialDays ?? 14) * 24 * 60 * 60 * 1000)
          : null;
      await tx.$executeRawUnsafe(
        `UPDATE subscriptions SET max_streams = $1, max_sites = $2, max_viewers = $3, ai_capacity_fps = $4, trial_ends_at = $5 WHERE id = $6`,
        dto.maxStreams ?? dto.maxCameras ?? 25,
        dto.maxSites ?? 5,
        dto.maxViewers ?? 10,
        dto.aiCapacityFps ?? 20,
        trialEndsAt,
        subscription.id,
      );

      const b = (dto.brandingJson ?? {}) as Record<string, unknown>;
      const brandDisplayName =
        typeof b.brandDisplayName === 'string' && b.brandDisplayName.trim()
          ? b.brandDisplayName.trim()
          : dto.organizationName;
      const brandShortName =
        typeof b.brandShortName === 'string' && b.brandShortName.trim()
          ? b.brandShortName.trim()
          : brandDisplayName.slice(0, 14);
      const logoDataUrl = typeof b.logoDataUrl === 'string' ? b.logoDataUrl : null;
      const faviconDataUrl = typeof b.faviconDataUrl === 'string' ? b.faviconDataUrl : null;
      const primaryColor =
        typeof b.primaryColor === 'string' && /^#[0-9A-Fa-f]{6}$/.test(b.primaryColor)
          ? b.primaryColor
          : '#1E3A8A';
      const accentColor =
        typeof b.accentColor === 'string' && /^#[0-9A-Fa-f]{6}$/.test(b.accentColor)
          ? b.accentColor
          : '#2563EB';
      this.validateBrandImage(logoDataUrl, 'Main Logo');
      this.validateBrandImage(faviconDataUrl, 'Favicon');

      await tx.$executeRawUnsafe(
        `INSERT INTO organization_branding (id, organization_id, brand_display_name, brand_short_name, logo_asset_id, logo_data_url, favicon_asset_id, favicon_data_url, primary_color, accent_color, updated_by, created_at, updated_at)
         VALUES (gen_random_uuid(), $1, $2, $3, $4, $5, $6, $7, $8, $9, 'super-admin-owner', NOW(), NOW())`,
        org.id,
        brandDisplayName,
        brandShortName,
        logoDataUrl ? `asset-logo-${org.id.slice(0, 8)}` : null,
        logoDataUrl,
        faviconDataUrl ? `asset-fav-${org.id.slice(0, 8)}` : null,
        faviconDataUrl,
        primaryColor,
        accentColor,
      );

      const grantedModels = allModels.filter((m) => allowedModelSet.has(m.slug)).map((m) => m.slug);

      await tx.auditLog.create({
        data: {
          organizationId: org.id,
          action: 'SUPER_ADMIN_ORG_PROVISIONED',
          resourceType: 'ORGANIZATION',
          resourceId: org.id,
          metadata: {
            grantedActions: actions,
            grantedModels,
            allowedPages: org.allowedPages,
            maxCameras: subscription.maxCameras,
            maxUsers: subscription.maxUsers,
          },
        },
      });

      return {
        organization: org,
        defaultSite: site,
        owner,
        subscription,
        grantedActions: actions,
        grantedModels,
      };
    }, { maxWait: 10000, timeout: 25000 });
  }

  async updateEntitlements(orgId: string, dto: UpdateOrgEntitlementsDto) {
    const sub = await this.prisma.subscription.findFirst({
      where: { organizationId: orgId },
      orderBy: { createdAt: 'desc' },
    });
    if (!sub) throw new NotFoundException('Organization subscription not found');

    return this.prisma.$transaction(async (tx) => {
      if (dto.allowedPages !== undefined) {
        await tx.organization.update({
          where: { id: orgId },
          data: { allowedPages: dto.allowedPages },
        });
      }

      const updatedSub = await tx.subscription.update({
        where: { id: sub.id },
        data: {
          ...(dto.planCode !== undefined ? { planCode: dto.planCode } : {}),
          ...(dto.maxCameras !== undefined ? { maxCameras: dto.maxCameras } : {}),
          ...(dto.maxUsers !== undefined ? { maxUsers: dto.maxUsers } : {}),
          ...(dto.maxAiModelsPerCam !== undefined ? { maxAiModelsPerCam: dto.maxAiModelsPerCam } : {}),
          ...(dto.storageGbLimit !== undefined ? { storageGbLimit: dto.storageGbLimit } : {}),
          ...(dto.status !== undefined ? { status: dto.status } : {}),
        },
      });

      if (dto.allowedActions !== undefined) {
        const allowedActionSet = new Set(dto.allowedActions);
        await tx.organizationActionEntitlement.deleteMany({ where: { organizationId: orgId } });
        await tx.organizationActionEntitlement.createMany({
          data: Object.values(PermissionAction).map((action) => ({
            organizationId: orgId,
            action,
            enabled: allowedActionSet.has(action),
          })),
        });
      }

      if (dto.allowedModelSlugs !== undefined) {
        const allModels = await tx.aiModel.findMany({ where: { isActive: true } });
        const allowedModelSet = new Set(dto.allowedModelSlugs);
        await tx.organizationModelEntitlement.deleteMany({ where: { organizationId: orgId } });
        if (allModels.length > 0) {
          await tx.organizationModelEntitlement.createMany({
            data: allModels.map((model) => ({
              organizationId: orgId,
              modelId: model.id,
              enabled: allowedModelSet.has(model.slug),
            })),
          });
        }
      }

      return updatedSub;
    }, { maxWait: 10000, timeout: 25000 });
  }
}
