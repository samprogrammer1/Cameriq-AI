import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PermissionAction, PermissionResource } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreatePlanDto,
  ProvisionOrganizationDto,
  UpdateInquiryDto,
  UpdateOrgEntitlementsDto,
  UpdatePlanDto,
} from './super-admin.dto';

@Injectable()
export class SuperAdminService {
  constructor(private readonly prisma: PrismaService) {}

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
    const baseSlug = dto.organizationName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
    const slug = `${baseSlug || 'client'}-${Math.random().toString(36).slice(2, 6)}`;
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

      for (const perm of permissions) {
        await tx.rolePermission.create({
          data: { roleId: clientRole.id, permissionId: perm.id, scopeLevel: PermissionResource.ORG },
        });
      }

      for (const action of Object.values(PermissionAction)) {
        await tx.organizationActionEntitlement.create({
          data: { organizationId: org.id, action, enabled: allowedActionSet.has(action) },
        });
      }

      for (const model of allModels) {
        await tx.organizationModelEntitlement.create({
          data: { organizationId: org.id, modelId: model.id, enabled: allowedModelSet.has(model.slug) },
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
          status: 'active',
          maxCameras: dto.maxCameras ?? 25,
          maxUsers: dto.maxUsers ?? 20,
          maxAiModelsPerCam: dto.maxAiModelsPerCam ?? 4,
          storageGbLimit: dto.storageGbLimit ?? 100,
        },
      });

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
    });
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
        for (const action of Object.values(PermissionAction)) {
          await tx.organizationActionEntitlement.create({
            data: { organizationId: orgId, action, enabled: allowedActionSet.has(action) },
          });
        }
      }

      if (dto.allowedModelSlugs !== undefined) {
        const allModels = await tx.aiModel.findMany({ where: { isActive: true } });
        const allowedModelSet = new Set(dto.allowedModelSlugs);
        await tx.organizationModelEntitlement.deleteMany({ where: { organizationId: orgId } });
        for (const model of allModels) {
          await tx.organizationModelEntitlement.create({
            data: { organizationId: orgId, modelId: model.id, enabled: allowedModelSet.has(model.slug) },
          });
        }
      }

      return updatedSub;
    });
  }
}
