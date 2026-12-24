import { SetMetadata } from '@nestjs/common';
import { PermissionAction, PermissionResource } from '@prisma/client';

export const PERMISSION_KEY = 'cameriq_required_permission';

export interface RequiredPermissionMeta {
  action: PermissionAction;
  resource?: PermissionResource;
}

export const RequirePermission = (action: PermissionAction, resource?: PermissionResource) =>
  SetMetadata(PERMISSION_KEY, { action, resource } satisfies RequiredPermissionMeta);
