import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { JwtUserPayload } from '@cameriq/shared-types';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    configService: ConfigService,
    private readonly prisma: PrismaService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: configService.get<string>('JWT_ACCESS_SECRET', 'dev_access_secret_change_in_prod'),
    });
  }

  async validate(payload: JwtUserPayload): Promise<JwtUserPayload> {
    const org = await this.prisma.organization.findFirst({
      where: { id: payload.organizationId, deletedAt: null },
      select: { accountStatus: true },
    });
    if (!org || org.accountStatus === 'SUSPENDED') {
      throw new UnauthorizedException('Your plan is expired or account is suspended.');
    }

    const sub = await this.prisma.subscription.findFirst({
      where: { organizationId: payload.organizationId },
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

    return {
      sub: payload.sub,
      organizationId: payload.organizationId,
      email: payload.email,
      roles: payload.roles,
    };
  }
}
