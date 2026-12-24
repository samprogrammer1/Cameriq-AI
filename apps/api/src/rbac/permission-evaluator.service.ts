import { Injectable } from '@nestjs/common';
import { PermissionAction, PermissionEffect, PermissionResource } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

export interface PermissionCheckContext {
  userId: string;
  organizationId: string;
  action: PermissionAction;
  resource?: PermissionResource;
  siteId?: string;
  cameraId?: string;
}

@Injectable()
export class PermissionEvaluatorService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Evaluates permissions using Cameriq AI's 5-level hierarchy:
   * 1. Organization tenant match
   * 2. Explicit camera-level overrides (DENY takes precedence over ALLOW; checks expiry)
   * 3. Role-based permissions (Org-wide or Site-scoped; checks role assignment expiry)
   */
  async hasPermission(ctx: PermissionCheckContext): Promise<boolean> {
    const now = new Date();

    // 0. Super Admin Organization Action Entitlement Gate
    const orgEntitlementsCount = await this.prisma.organizationActionEntitlement.count({
      where: { organizationId: ctx.organizationId },
    });
    if (orgEntitlementsCount > 0) {
      const actionEnt = await this.prisma.organizationActionEntitlement.findUnique({
        where: {
          organizationId_action: {
            organizationId: ctx.organizationId,
            action: ctx.action,
          },
        },
      });
      if (!actionEnt || !actionEnt.enabled) {
        return false;
      }
    }

    if (ctx.cameraId) {
      const camera = await this.prisma.camera.findFirst({
        where: { id: ctx.cameraId, organizationId: ctx.organizationId, deletedAt: null },
        select: { id: true, siteId: true },
      });
      if (!camera) {
        return false;
      }
      ctx.siteId = ctx.siteId ?? camera.siteId;

      const overrides = await this.prisma.cameraPermission.findMany({
        where: {
          organizationId: ctx.organizationId,
          userId: ctx.userId,
          cameraId: ctx.cameraId,
          permission: { action: ctx.action },
          OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
        },
      });

      if (overrides.some((o) => o.effect === PermissionEffect.DENY)) {
        return false;
      }

      const allowOverride = overrides.find((o) => o.effect === PermissionEffect.ALLOW);
      if (allowOverride) {
        if (allowOverride.isEmergency) {
          await this.prisma.auditLog.create({
            data: {
              organizationId: ctx.organizationId,
              actorId: ctx.userId,
              action: 'EMERGENCY_CAMERA_ACCESS_USED',
              resourceType: 'CAMERA',
              resourceId: ctx.cameraId,
              metadata: {
                permissionAction: ctx.action,
                reason: allowOverride.reason ?? 'Emergency access',
              },
            },
          });
        }
        return true;
      }
    }

    const userRoles = await this.prisma.userRole.findMany({
      where: {
        userId: ctx.userId,
        user: { organizationId: ctx.organizationId, deletedAt: null, status: 'ACTIVE' },
        OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
      },
      include: {
        role: {
          include: {
            rolePermissions: {
              include: { permission: true },
            },
          },
        },
      },
    });

    for (const ur of userRoles) {
      // If role assignment is scoped to a specific site, enforce site match
      if (ur.siteId && ctx.siteId && ur.siteId !== ctx.siteId) {
        continue;
      }

      const hasAction = ur.role.rolePermissions.some(
        (rp) =>
          rp.permission.action === ctx.action &&
          (!ctx.resource || rp.permission.resource === ctx.resource),
      );

      if (hasAction) {
        return true;
      }
    }

    return false;
  }
}
