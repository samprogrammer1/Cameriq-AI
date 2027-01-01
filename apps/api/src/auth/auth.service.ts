import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { AuthTokensResponse, JwtUserPayload, SystemRoleSlug } from '@cameriq/shared-types';
import { PrismaService } from '../prisma/prisma.service';
import { LoginDto, RegisterOrgDto } from './auth.dto';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  async registerOrganization(dto: RegisterOrgDto): Promise<AuthTokensResponse> {
    const baseSlug = dto.organizationName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
    const slug = `${baseSlug || 'org'}-${Math.random().toString(36).slice(2, 6)}`;

    const existingOrg = await this.prisma.organization.findUnique({ where: { slug } });
    if (existingOrg) {
      throw new ConflictException('Organization slug already exists');
    }

    const ownerRole = await this.prisma.role.findFirst({
      where: { organizationId: null, slug: SystemRoleSlug.ORG_OWNER },
    });
    if (!ownerRole) {
      throw new Error('System roles not seeded. Run prisma db seed.');
    }

    const passwordHash = await bcrypt.hash(dto.password, 12);

    const result = await this.prisma.$transaction(async (tx) => {
      const org = await tx.organization.create({
        data: {
          name: dto.organizationName,
          slug,
          industryType: dto.industryType ?? 'general',
        },
      });

      const defaultSite = await tx.site.create({
        data: {
          organizationId: org.id,
          name: 'Main Site',
          timezone: 'UTC',
        },
      });

      const user = await tx.user.create({
        data: {
          organizationId: org.id,
          email: dto.email.toLowerCase(),
          fullName: dto.fullName,
          passwordHash,
        },
      });

      await tx.userRole.create({
        data: {
          userId: user.id,
          roleId: ownerRole.id,
        },
      });

      await tx.subscription.create({
        data: {
          organizationId: org.id,
          planCode: 'starter',
          status: 'active',
          maxCameras: 10,
          maxAiModelsPerCam: 4,
          storageGbLimit: 100,
        },
      });

      await tx.auditLog.create({
        data: {
          organizationId: org.id,
          actorId: user.id,
          action: 'ORGANIZATION_REGISTERED',
          resourceType: 'ORGANIZATION',
          resourceId: org.id,
          metadata: { defaultSiteId: defaultSite.id },
        },
      });

      return { org, user };
    });

    return this.issueTokens(result.user.id, result.org.id, result.org.name, result.user.email, result.user.fullName, [
      SystemRoleSlug.ORG_OWNER,
    ]);
  }

  async login(dto: LoginDto): Promise<AuthTokensResponse> {
    const email = dto.email.toLowerCase();
    let user = await this.prisma.user.findFirst({
      where: {
        email,
        deletedAt: null,
        organization: dto.organizationSlug ? { slug: dto.organizationSlug } : undefined,
      },
      include: {
        organization: true,
        userRoles: { include: { role: true } },
      },
    });

    if (!user || user.status !== 'ACTIVE') {
      throw new UnauthorizedException('Invalid credentials');
    }

    let valid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!valid && !dto.organizationSlug && typeof this.prisma.user.findMany === 'function') {
      const candidates = await this.prisma.user.findMany({
        where: { email, deletedAt: null, status: 'ACTIVE' },
        include: {
          organization: true,
          userRoles: { include: { role: true } },
        },
        orderBy: { createdAt: 'desc' },
      });
      for (const candidate of candidates) {
        if (candidate.id === user.id) continue;
        if (await bcrypt.compare(dto.password, candidate.passwordHash)) {
          user = candidate;
          valid = true;
          break;
        }
      }
    }
    if (!valid) {
      throw new UnauthorizedException('Invalid credentials');
    }

    await this.assertOrgActive(user.organizationId);

    const roles = user.userRoles
      .filter((ur) => !ur.expiresAt || ur.expiresAt > new Date())
      .map((ur) => ur.role.slug);

    await this.prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    return this.issueTokens(user.id, user.organizationId, user.organization.name, user.email, user.fullName, roles);
  }

  private async assertOrgActive(organizationId: string): Promise<void> {
    const org = await this.prisma.organization.findFirst({
      where: { id: organizationId, deletedAt: null },
      select: { accountStatus: true },
    });
    if (!org || org.accountStatus === 'SUSPENDED') {
      throw new UnauthorizedException('Your plan is expired or account is suspended. Please contact support.');
    }

    const sub = await this.prisma.subscription.findFirst({
      where: { organizationId },
      orderBy: { createdAt: 'desc' },
      select: { status: true, currentPeriodEnd: true },
    });
    if (sub) {
      const subStatus = (sub.status || '').toLowerCase();
      const isExpiredDate = sub.currentPeriodEnd && sub.currentPeriodEnd.getTime() < Date.now();
      if (['expired', 'canceled', 'cancelled', 'suspended'].includes(subStatus) || isExpiredDate) {
        throw new UnauthorizedException('Your plan is expired. Please renew your subscription.');
      }
    }
  }

  async refresh(refreshToken: string): Promise<AuthTokensResponse> {
    let payload: JwtUserPayload;
    try {
      payload = await this.jwtService.verifyAsync<JwtUserPayload>(refreshToken, {
        secret: this.configService.get<string>('JWT_REFRESH_SECRET', 'dev_refresh_secret_change_in_prod'),
      });
    } catch {
      throw new UnauthorizedException('Invalid refresh token');
    }

    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      include: {
        organization: true,
        userRoles: { include: { role: true } },
      },
    });

    if (!user || !user.refreshTokenHash || user.status !== 'ACTIVE') {
      throw new UnauthorizedException('Refresh token revoked');
    }

    await this.assertOrgActive(user.organizationId);

    const matches = await bcrypt.compare(refreshToken, user.refreshTokenHash);
    if (!matches) {
      // Reuse detection: revoke active refresh token
      await this.prisma.user.update({ where: { id: user.id }, data: { refreshTokenHash: null } });
      throw new UnauthorizedException('Refresh token reuse detected');
    }

    const roles = user.userRoles
      .filter((ur) => !ur.expiresAt || ur.expiresAt > new Date())
      .map((ur) => ur.role.slug);

    return this.issueTokens(user.id, user.organizationId, user.organization.name, user.email, user.fullName, roles);
  }

  async logout(userId: string): Promise<void> {
    await this.prisma.user.update({
      where: { id: userId },
      data: { refreshTokenHash: null },
    });
  }

  async getMe(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        fullName: true,
        organizationId: true,
        status: true,
        organization: { select: { id: true, name: true, slug: true, industryType: true, deploymentMode: true } },
        userRoles: { include: { role: { select: { id: true, name: true, slug: true } }, site: { select: { id: true, name: true } } } },
      },
    });
    if (!user) throw new UnauthorizedException('User not found');
    return user;
  }

  private async issueTokens(
    userId: string,
    organizationId: string,
    organizationName: string,
    email: string,
    fullName: string,
    roles: string[],
  ): Promise<AuthTokensResponse> {
    const payload: JwtUserPayload = { sub: userId, organizationId, email, roles };

    const accessToken = await this.jwtService.signAsync(payload, {
      secret: this.configService.get<string>('JWT_ACCESS_SECRET', 'dev_access_secret_change_in_prod'),
      expiresIn: '15m',
    });

    const refreshToken = await this.jwtService.signAsync(payload, {
      secret: this.configService.get<string>('JWT_REFRESH_SECRET', 'dev_refresh_secret_change_in_prod'),
      expiresIn: '7d',
    });

    const refreshTokenHash = await bcrypt.hash(refreshToken, 10);
    await this.prisma.user.update({
      where: { id: userId },
      data: { refreshTokenHash },
    });

    return {
      accessToken,
      refreshToken,
      user: {
        id: userId,
        email,
        fullName,
        organizationId,
        organizationName,
        roles,
      },
    };
  }
}
