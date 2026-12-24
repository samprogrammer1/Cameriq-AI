import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtUserPayload } from '@cameriq/shared-types';
import { PermissionEvaluatorService } from './permission-evaluator.service';
import { PERMISSION_KEY, RequiredPermissionMeta } from './permissions.decorator';

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly evaluator: PermissionEvaluatorService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const required = this.reflector.getAllAndOverride<RequiredPermissionMeta | undefined>(
      PERMISSION_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!required) {
      return true;
    }

    const request = context.switchToHttp().getRequest<{
      user?: JwtUserPayload;
      params?: Record<string, string>;
      query?: Record<string, string>;
    }>();

    if (!request.user) {
      throw new ForbiddenException('Missing authenticated user context');
    }

    const cameraId = request.params?.cameraId ?? request.query?.cameraId;
    const siteId = request.params?.siteId ?? request.query?.siteId;

    const allowed = await this.evaluator.hasPermission({
      userId: request.user.sub,
      organizationId: request.user.organizationId,
      action: required.action,
      resource: required.resource,
      cameraId,
      siteId,
    });

    if (!allowed) {
      throw new ForbiddenException(`Insufficient permissions for action: ${required.action}`);
    }

    return true;
  }
}
