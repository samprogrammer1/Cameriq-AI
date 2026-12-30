import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PermissionAction, PermissionResource } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../prisma/prisma.service';
import { CreateRoleDto, CreateSiteDto, CreateSupportTicketDto, CreateUserDto, UpdateRoleDto, UpdateUserDto, UpsertBrandingDto } from './organizations.dto';

@Injectable()
export class OrganizationsService {
  constructor(private readonly prisma: PrismaService) {}

  async getOverviewStats(organizationId: string) {
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);

    const [totalCameras, onlineCameras, offlineCameras, todayEvents, criticalIncidents] =
      await Promise.all([
        this.prisma.camera.count({ where: { organizationId, deletedAt: null } }),
        this.prisma.camera.count({ where: { organizationId, deletedAt: null, streamStatus: 'ONLINE' } }),
        this.prisma.camera.count({ where: { organizationId, deletedAt: null, streamStatus: 'OFFLINE' } }),
        this.prisma.detectionEvent.count({
          where: { organizationId, occurredAt: { gte: startOfDay } },
        }),
        this.prisma.detectionEvent.count({
          where: { organizationId, severity: 'CRITICAL', status: { in: ['NEW', 'ACKNOWLEDGED'] } },
        }),
      ]);

    return {
      totalCameras,
      onlineCameras,
      offlineCameras,
      activeAlerts: criticalIncidents,
      todayEvents,
      vehiclesDetected: 0,
      peopleDetected: 0,
      criticalIncidents,
    };
  }

  async getEntitlements(organizationId: string, userId?: string) {
    const now = new Date();
    const [org, subscription, userCount, cameraCount, actionEnts, modelEnts, userRoles] =
      await Promise.all([
        this.prisma.organization.findUnique({
          where: { id: organizationId },
          select: { allowedPages: true },
        }),
        this.prisma.subscription.findFirst({
          where: { organizationId },
          orderBy: { createdAt: 'desc' },
        }),
        this.prisma.user.count({ where: { organizationId, deletedAt: null } }),
        this.prisma.camera.count({ where: { organizationId, deletedAt: null } }),
        this.prisma.organizationActionEntitlement.findMany({ where: { organizationId } }),
        this.prisma.organizationModelEntitlement.findMany({
          where: { organizationId, enabled: true },
          include: { model: { select: { id: true, slug: true, name: true } } },
        }),
        userId
          ? this.prisma.userRole.findMany({
              where: {
                userId,
                user: { organizationId, deletedAt: null, status: 'ACTIVE' },
                OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
              },
              include: {
                role: {
                  include: {
                    rolePermissions: { include: { permission: true } },
                  },
                },
              },
            })
          : Promise.resolve([]),
      ]);

    const allowedActions =
      actionEnts.length > 0
        ? actionEnts.filter((a) => a.enabled).map((a) => a.action)
        : Object.values(PermissionAction);

    const orgAllowedSet = new Set(allowedActions);
    const roleActionSet = new Set<PermissionAction>();
    for (const ur of userRoles) {
      for (const rp of ur.role.rolePermissions) {
        if (orgAllowedSet.has(rp.permission.action)) {
          roleActionSet.add(rp.permission.action);
        }
      }
    }

    const userActions = userId ? Array.from(roleActionSet) : allowedActions;

    return {
      subscription,
      usage: { users: userCount, cameras: cameraCount },
      allowedPages: org?.allowedPages ?? [
        'overview',
        'live',
        'cameras',
        'events',
        'models',
        'yellow-guard',
        'extinguishers',
        'vehicles',
        'safety',
        'assistant',
        'reports',
        'users',
        'integrations',
        'billing',
        'settings',
      ],
      allowedActions,
      userActions,
      allowedModels: modelEnts.map((m) => m.model),
    };
  }

  listSites(organizationId: string) {
    return this.prisma.site.findMany({
      where: { organizationId, deletedAt: null },
      include: { _count: { select: { cameras: true, buildings: true } } },
      orderBy: { createdAt: 'asc' },
    });
  }

  createSite(organizationId: string, dto: CreateSiteDto) {
    return this.prisma.site.create({
      data: {
        organizationId,
        name: dto.name,
        timezone: dto.timezone ?? 'UTC',
        address: dto.address,
      },
    });
  }

  listUsers(organizationId: string) {
    return this.prisma.user.findMany({
      where: { organizationId, deletedAt: null },
      select: {
        id: true,
        email: true,
        fullName: true,
        status: true,
        lastLoginAt: true,
        createdAt: true,
        userRoles: {
          include: {
            role: { select: { id: true, name: true, slug: true } },
            site: { select: { id: true, name: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createUser(organizationId: string, actorId: string, dto: CreateUserDto) {
    const email = dto.email.toLowerCase();
    const [existing, sub, activeUsersCount] = await Promise.all([
      this.prisma.user.findUnique({
        where: { organizationId_email: { organizationId, email } },
      }),
      this.prisma.subscription.findFirst({
        where: { organizationId },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.user.count({ where: { organizationId, deletedAt: null } }),
    ]);

    if (existing) {
      throw new ConflictException('User with this email already exists in the organization');
    }

    if (sub && activeUsersCount >= sub.maxUsers) {
      throw new ForbiddenException(
        `User limit reached (${sub.maxUsers} users allowed on your '${sub.planCode}' package).`,
      );
    }

    const role = await this.prisma.role.findFirst({
      where: {
        slug: dto.roleSlug,
        OR: [{ organizationId: null }, { organizationId }],
      },
    });
    if (!role) {
      throw new NotFoundException(`Role '${dto.roleSlug}' not found`);
    }

    const passwordHash = await bcrypt.hash(dto.password, 12);

    return this.prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          organizationId,
          email,
          fullName: dto.fullName,
          passwordHash,
        },
        select: { id: true, email: true, fullName: true, status: true, createdAt: true },
      });

      await tx.userRole.create({
        data: {
          userId: user.id,
          roleId: role.id,
          siteId: dto.siteId || null,
        },
      });

      await tx.auditLog.create({
        data: {
          organizationId,
          actorId,
          action: 'USER_CREATED',
          resourceType: 'USER',
          resourceId: user.id,
          metadata: { roleSlug: dto.roleSlug, siteId: dto.siteId ?? null },
        },
      });

      return user;
    });
  }

  async updateUser(organizationId: string, actorId: string, userId: string, dto: UpdateUserDto) {
    const user = await this.prisma.user.findFirst({
      where: { id: userId, organizationId, deletedAt: null },
    });
    if (!user) throw new NotFoundException('User not found in organization');

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.user.update({
        where: { id: userId },
        data: {
          ...(dto.status !== undefined ? { status: dto.status } : {}),
        },
        select: { id: true, email: true, fullName: true, status: true },
      });

      if (dto.roleSlug !== undefined) {
        const role = await tx.role.findFirst({
          where: {
            slug: dto.roleSlug,
            OR: [{ organizationId: null }, { organizationId }],
          },
        });
        if (!role) throw new NotFoundException(`Role '${dto.roleSlug}' not found`);

        await tx.userRole.deleteMany({ where: { userId } });
        await tx.userRole.create({
          data: {
            userId,
            roleId: role.id,
            siteId: dto.siteId || null,
          },
        });
      }

      await tx.auditLog.create({
        data: {
          organizationId,
          actorId,
          action: 'USER_UPDATED',
          resourceType: 'USER',
          resourceId: userId,
          metadata: { status: dto.status, roleSlug: dto.roleSlug, siteId: dto.siteId },
        },
      });

      return updated;
    });
  }

  async listRoles(organizationId: string) {
    const roles = await this.prisma.role.findMany({
      where: { OR: [{ organizationId: null }, { organizationId }] },
      include: {
        rolePermissions: { include: { permission: true } },
      },
      orderBy: { name: 'asc' },
    });

    // If the organization customized a default role, prefer the org-scoped override over the global template
    const bySlug = new Map<string, (typeof roles)[number]>();
    for (const r of roles) {
      const prev = bySlug.get(r.slug);
      if (!prev || r.organizationId === organizationId) {
        bySlug.set(r.slug, r);
      }
    }
    return Array.from(bySlug.values()).sort((a, b) => a.name.localeCompare(b.name));
  }

  async createRole(organizationId: string, actorId: string, dto: CreateRoleDto) {
    const slug = `${dto.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/(^_|_$)/g, '')}_${Math.random().toString(36).slice(2, 5)}`;

    // Enforce organization action ceiling: cannot create a role with actions not granted to this org
    const orgEntitlements = await this.prisma.organizationActionEntitlement.findMany({
      where: { organizationId },
    });
    const allowedSet =
      orgEntitlements.length > 0
        ? new Set(orgEntitlements.filter((e) => e.enabled).map((e) => e.action))
        : new Set(Object.values(PermissionAction));

    const disallowed = dto.actions.filter((a) => !allowedSet.has(a));
    if (disallowed.length > 0) {
      throw new ForbiddenException(
        `Actions not permitted for your organization: ${disallowed.join(', ')}`,
      );
    }

    const permissions = await this.prisma.permission.findMany({
      where: { action: { in: dto.actions } },
    });

    return this.prisma.$transaction(async (tx) => {
      const role = await tx.role.create({
        data: {
          organizationId,
          name: dto.name,
          slug,
          isSystem: false,
          description: dto.description,
        },
      });

      if (permissions.length > 0) {
        await tx.rolePermission.createMany({
          data: permissions.map((perm) => ({
            roleId: role.id,
            permissionId: perm.id,
            scopeLevel: PermissionResource.ORG,
          })),
        });
      }

      await tx.auditLog.create({
        data: {
          organizationId,
          actorId,
          action: 'CUSTOM_ROLE_CREATED',
          resourceType: 'ROLE',
          resourceId: role.id,
          metadata: { name: dto.name, actions: dto.actions },
        },
      });

      return role;
    }, { maxWait: 10000, timeout: 25000 });
  }

  async updateRole(organizationId: string, actorId: string, roleId: string, dto: UpdateRoleDto) {
    const existing = await this.prisma.role.findFirst({
      where: {
        id: roleId,
        OR: [{ organizationId }, { organizationId: null }],
      },
      include: { rolePermissions: true },
    });
    if (!existing) {
      throw new NotFoundException('Role not found in your organization');
    }

    if (existing.slug === 'org_owner') {
      throw new ForbiddenException('Organization Owner role cannot be restricted');
    }

    let permissionsToAssign: Array<{ id: string }> | null = null;
    if (dto.actions !== undefined) {
      const orgEntitlements = await this.prisma.organizationActionEntitlement.findMany({
        where: { organizationId },
      });
      const allowedSet =
        orgEntitlements.length > 0
          ? new Set(orgEntitlements.filter((e) => e.enabled).map((e) => e.action))
          : new Set(Object.values(PermissionAction));

      const disallowed = dto.actions.filter((a) => !allowedSet.has(a));
      if (disallowed.length > 0) {
        throw new ForbiddenException(
          `Actions not permitted for your organization: ${disallowed.join(', ')}`,
        );
      }

      permissionsToAssign = await this.prisma.permission.findMany({
        where: { action: { in: dto.actions } },
        select: { id: true },
      });
    }

    return this.prisma.$transaction(async (tx) => {
      let targetRoleId = existing.id;
      let updatedRole;

      if (existing.organizationId === null) {
        // Create org-scoped override for this default role so other tenants remain untouched
        updatedRole = await tx.role.create({
          data: {
            organizationId,
            slug: existing.slug,
            name: dto.name ?? existing.name,
            description: dto.description ?? existing.description,
            isSystem: false,
          },
        });
        targetRoleId = updatedRole.id;

        // Migrate any users in this organization from global default role to the org override
        await tx.userRole.updateMany({
          where: {
            roleId: existing.id,
            user: { organizationId },
          },
          data: { roleId: targetRoleId },
        });
      } else {
        updatedRole = await tx.role.update({
          where: { id: roleId },
          data: {
            ...(dto.name !== undefined ? { name: dto.name } : {}),
            ...(dto.description !== undefined ? { description: dto.description } : {}),
          },
        });
      }

      if (permissionsToAssign !== null) {
        await tx.rolePermission.deleteMany({ where: { roleId: targetRoleId } });
        if (permissionsToAssign.length > 0) {
          await tx.rolePermission.createMany({
            data: permissionsToAssign.map((perm) => ({
              roleId: targetRoleId,
              permissionId: perm.id,
              scopeLevel: PermissionResource.ORG,
            })),
          });
        }
      } else if (existing.organizationId === null && existing.rolePermissions.length > 0) {
        await tx.rolePermission.createMany({
          data: existing.rolePermissions.map((rp) => ({
            roleId: targetRoleId,
            permissionId: rp.permissionId,
            scopeLevel: rp.scopeLevel,
          })),
        });
      }

      await tx.auditLog.create({
        data: {
          organizationId,
          actorId,
          action: 'ROLE_UPDATED',
          resourceType: 'ROLE',
          resourceId: targetRoleId,
          metadata: { name: dto.name, actions: dto.actions, sourceRoleId: existing.id },
        },
      });

      return updatedRole;
    }, { maxWait: 10000, timeout: 25000 });
  }

  async listTickets(organizationId: string) {
    const prismaAny = this.prisma as unknown as Record<string, any>;
    if (prismaAny.supportTicket?.findMany) {
      return prismaAny.supportTicket.findMany({
        where: { organizationId },
        orderBy: { createdAt: 'desc' },
      });
    }
    return this.prisma.$queryRawUnsafe(
      `SELECT id, organization_id as "organizationId", created_by as "createdBy", subject, description, priority, status::text as status, assigned_to as "assignedTo", created_at as "createdAt", updated_at as "updatedAt" FROM support_tickets WHERE organization_id = $1 ORDER BY created_at DESC`,
      organizationId,
    );
  }

  async createTicket(organizationId: string, actorId: string, dto: CreateSupportTicketDto) {
    const prismaAny = this.prisma as unknown as Record<string, any>;
    if (prismaAny.supportTicket?.create) {
      return prismaAny.supportTicket.create({
        data: {
          organizationId,
          createdBy: actorId,
          subject: dto.subject,
          description: dto.description,
          priority: dto.priority ?? 'MEDIUM',
        },
      });
    }
    await this.prisma.$executeRawUnsafe(
      `INSERT INTO support_tickets (id, organization_id, created_by, subject, description, priority, status, created_at, updated_at) VALUES (gen_random_uuid(), $1, $2, $3, $4, $5, 'OPEN'::"TicketStatus", NOW(), NOW())`,
      organizationId,
      actorId,
      dto.subject,
      dto.description,
      dto.priority ?? 'MEDIUM',
    );
    return { subject: dto.subject, priority: dto.priority ?? 'MEDIUM', status: 'OPEN' };
  }

  private validateBrandImage(dataUrl: string | undefined, label: string) {
    if (!dataUrl) return;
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

  async getBranding(organizationId: string) {
    const org = await this.prisma.organization.findFirst({
      where: { id: organizationId, deletedAt: null },
      select: { id: true, name: true },
    });
    if (!org) throw new NotFoundException('Organization not found');

    const rows = (await this.prisma.$queryRawUnsafe(
      `SELECT id, organization_id as "organizationId", brand_display_name as "brandDisplayName", brand_short_name as "brandShortName", logo_asset_id as "logoAssetId", logo_data_url as "logoDataUrl", favicon_asset_id as "faviconAssetId", favicon_data_url as "faviconDataUrl", primary_color as "primaryColor", accent_color as "accentColor", updated_at as "updatedAt" FROM organization_branding WHERE organization_id = $1 LIMIT 1`,
      organizationId,
    ).catch(() => [])) as Array<Record<string, unknown>>;

    if (rows.length > 0) return rows[0];
    return {
      organizationId: org.id,
      brandDisplayName: org.name,
      brandShortName: org.name.slice(0, 14),
      logoAssetId: null,
      logoDataUrl: null,
      faviconAssetId: null,
      faviconDataUrl: null,
      primaryColor: '#1E3A8A',
      accentColor: '#2563EB',
    };
  }

  async upsertBranding(organizationId: string, actorId: string | null, dto: UpsertBrandingDto) {
    const org = await this.prisma.organization.findFirst({
      where: { id: organizationId, deletedAt: null },
      select: { id: true },
    });
    if (!org) throw new NotFoundException('Organization not found');

    this.validateBrandImage(dto.logoDataUrl, 'Main Logo');
    this.validateBrandImage(dto.faviconDataUrl, 'Favicon');

    const primaryColor = /^#[0-9A-Fa-f]{6}$/.test(dto.primaryColor ?? '') ? dto.primaryColor! : '#1E3A8A';
    const accentColor = /^#[0-9A-Fa-f]{6}$/.test(dto.accentColor ?? '') ? dto.accentColor! : '#2563EB';
    const logoAssetId = dto.logoDataUrl ? `asset-logo-${organizationId.slice(0, 8)}` : null;
    const faviconAssetId = dto.faviconDataUrl ? `asset-fav-${organizationId.slice(0, 8)}` : null;

    await this.prisma.$executeRawUnsafe(
      `INSERT INTO organization_branding (id, organization_id, brand_display_name, brand_short_name, logo_asset_id, logo_data_url, favicon_asset_id, favicon_data_url, primary_color, accent_color, updated_by, created_at, updated_at)
       VALUES (gen_random_uuid(), $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, NOW(), NOW())
       ON CONFLICT (organization_id) DO UPDATE SET
         brand_display_name = EXCLUDED.brand_display_name,
         brand_short_name = EXCLUDED.brand_short_name,
         logo_asset_id = COALESCE(EXCLUDED.logo_asset_id, organization_branding.logo_asset_id),
         logo_data_url = COALESCE(EXCLUDED.logo_data_url, organization_branding.logo_data_url),
         favicon_asset_id = COALESCE(EXCLUDED.favicon_asset_id, organization_branding.favicon_asset_id),
         favicon_data_url = COALESCE(EXCLUDED.favicon_data_url, organization_branding.favicon_data_url),
         primary_color = EXCLUDED.primary_color,
         accent_color = EXCLUDED.accent_color,
         updated_by = EXCLUDED.updated_by,
         updated_at = NOW()`,
      organizationId,
      dto.brandDisplayName.trim(),
      dto.brandShortName?.trim() || dto.brandDisplayName.trim().slice(0, 14),
      logoAssetId,
      dto.logoDataUrl ?? null,
      faviconAssetId,
      dto.faviconDataUrl ?? null,
      primaryColor,
      accentColor,
      actorId,
    );

    await this.prisma.auditLog.create({
      data: {
        organizationId,
        actorId,
        action: 'ORGANIZATION_BRANDING_UPDATED',
        resourceType: 'ORGANIZATION_BRANDING',
        resourceId: organizationId,
        metadata: {
          brandDisplayName: dto.brandDisplayName.trim(),
          primaryColor,
          accentColor,
          hasLogo: Boolean(dto.logoDataUrl),
          hasFavicon: Boolean(dto.faviconDataUrl),
        },
      },
    });

    return this.getBranding(organizationId);
  }
}
