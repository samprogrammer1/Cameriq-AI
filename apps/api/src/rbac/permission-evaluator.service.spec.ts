import { PermissionAction, PermissionEffect, PermissionResource } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { PermissionEvaluatorService } from './permission-evaluator.service';

describe('PermissionEvaluatorService', () => {
  let service: PermissionEvaluatorService;
  let prisma: {
      organizationActionEntitlement: { count: jest.Mock; findUnique: jest.Mock };
      camera: { findFirst: jest.Mock };
      cameraPermission: { findMany: jest.Mock };
      userRole: { findMany: jest.Mock };
      auditLog: { create: jest.Mock };
    };

  beforeEach(() => {
    prisma = {
      organizationActionEntitlement: { count: jest.fn().mockResolvedValue(0), findUnique: jest.fn() },
      camera: { findFirst: jest.fn() },
      cameraPermission: { findMany: jest.fn() },
      userRole: { findMany: jest.fn() },
      auditLog: { create: jest.fn() },
    };
    service = new PermissionEvaluatorService(prisma as unknown as PrismaService);
  });

  it('denies access when Super Admin has disabled the action for the organization', async () => {
    prisma.organizationActionEntitlement.count.mockResolvedValue(3);
    prisma.organizationActionEntitlement.findUnique.mockResolvedValue(null);

    const allowed = await service.hasPermission({
      userId: 'user-1',
      organizationId: 'org-1',
      action: PermissionAction.CONFIGURE_AI,
    });

    expect(allowed).toBe(false);
  });

  it('denies access when camera does not belong to user organization (tenant isolation)', async () => {
    prisma.camera.findFirst.mockResolvedValue(null);

    const allowed = await service.hasPermission({
      userId: 'user-1',
      organizationId: 'org-1',
      cameraId: 'cam-other-org',
      action: PermissionAction.VIEW_LIVE,
    });

    expect(allowed).toBe(false);
    expect(prisma.cameraPermission.findMany).not.toHaveBeenCalled();
  });

  it('enforces explicit DENY override even if user has an org-wide role', async () => {
    prisma.camera.findFirst.mockResolvedValue({ id: 'cam-1', siteId: 'site-1' });
    prisma.cameraPermission.findMany.mockResolvedValue([
      { effect: PermissionEffect.DENY, isEmergency: false },
    ]);

    const allowed = await service.hasPermission({
      userId: 'user-1',
      organizationId: 'org-1',
      cameraId: 'cam-1',
      action: PermissionAction.VIEW_LIVE,
    });

    expect(allowed).toBe(false);
    expect(prisma.userRole.findMany).not.toHaveBeenCalled();
  });

  it('grants emergency ALLOW override and writes an audit log', async () => {
    prisma.camera.findFirst.mockResolvedValue({ id: 'cam-1', siteId: 'site-1' });
    prisma.cameraPermission.findMany.mockResolvedValue([
      { effect: PermissionEffect.ALLOW, isEmergency: true, reason: 'Fire alarm response' },
    ]);

    const allowed = await service.hasPermission({
      userId: 'user-1',
      organizationId: 'org-1',
      cameraId: 'cam-1',
      action: PermissionAction.VIEW_LIVE,
    });

    expect(allowed).toBe(true);
    expect(prisma.auditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          action: 'EMERGENCY_CAMERA_ACCESS_USED',
          resourceId: 'cam-1',
        }),
      }),
    );
  });

  it('enforces site-scoped role isolation', async () => {
    prisma.camera.findFirst.mockResolvedValue({ id: 'cam-1', siteId: 'site-2' });
    prisma.cameraPermission.findMany.mockResolvedValue([]);
    prisma.userRole.findMany.mockResolvedValue([
      {
        siteId: 'site-1',
        role: {
          rolePermissions: [
            { permission: { action: PermissionAction.VIEW_LIVE, resource: PermissionResource.CAMERA } },
          ],
        },
      },
    ]);

    const allowed = await service.hasPermission({
      userId: 'user-1',
      organizationId: 'org-1',
      cameraId: 'cam-1',
      action: PermissionAction.VIEW_LIVE,
    });

    expect(allowed).toBe(false);
  });

  it('grants access via matching org-wide role permission', async () => {
    prisma.userRole.findMany.mockResolvedValue([
      {
        siteId: null,
        role: {
          rolePermissions: [
            { permission: { action: PermissionAction.MANAGE_USERS, resource: PermissionResource.ORG } },
          ],
        },
      },
    ]);

    const allowed = await service.hasPermission({
      userId: 'user-1',
      organizationId: 'org-1',
      action: PermissionAction.MANAGE_USERS,
      resource: PermissionResource.ORG,
    });

    expect(allowed).toBe(true);
  });
});
