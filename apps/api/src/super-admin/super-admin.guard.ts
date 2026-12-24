import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';

@Injectable()
export class SuperAdminGuard implements CanActivate {
  constructor(
    private readonly configService: ConfigService,
    private readonly jwtService: JwtService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<{ headers: Record<string, string | undefined> }>();

    // 1. Internal worker / API key header support
    const providedKey = req.headers['x-super-admin-key'];
    const expectedKey = this.configService.get<string>(
      'SUPER_ADMIN_SECRET',
      'cameriq_super_admin_dev_key',
    );
    if (providedKey && providedKey === expectedKey) {
      return true;
    }

    // 2. Super Admin Owner JWT Bearer token
    const authHeader = req.headers['authorization'];
    if (authHeader?.startsWith('Bearer ')) {
      const token = authHeader.slice(7);
      try {
        const payload = await this.jwtService.verifyAsync<{ isSuperAdmin?: boolean }>(token, {
          secret: this.configService.get<string>('JWT_ACCESS_SECRET', 'dev_access_secret_change_in_prod'),
        });
        if (payload?.isSuperAdmin === true) {
          return true;
        }
      } catch {
        // Fall through to ForbiddenException
      }
    }

    throw new ForbiddenException('Super Admin authentication required');
  }
}
