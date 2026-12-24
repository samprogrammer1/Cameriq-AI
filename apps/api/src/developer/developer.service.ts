import { Injectable, NotFoundException } from '@nestjs/common';
import * as crypto from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { CreateApiKeyDto, CreateWebhookDto } from './developer.dto';

@Injectable()
export class DeveloperService {
  constructor(private readonly prisma: PrismaService) {}

  listApiKeys(organizationId: string) {
    return this.prisma.apiKey.findMany({
      where: { organizationId, revokedAt: null },
      select: {
        id: true,
        name: true,
        keyPrefix: true,
        scopes: true,
        lastUsedAt: true,
        expiresAt: true,
        createdAt: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createApiKey(organizationId: string, actorId: string, dto: CreateApiKeyDto) {
    const rawSecret = crypto.randomBytes(24).toString('hex');
    const fullKey = `cmq_live_${rawSecret}`;
    const keyPrefix = fullKey.slice(0, 16);
    const keyHash = crypto.createHash('sha256').update(fullKey).digest('hex');

    const record = await this.prisma.apiKey.create({
      data: {
        organizationId,
        name: dto.name,
        keyPrefix,
        keyHash,
        scopes: dto.scopes,
      },
      select: { id: true, name: true, keyPrefix: true, scopes: true, createdAt: true },
    });

    await this.prisma.auditLog.create({
      data: {
        organizationId,
        actorId,
        action: 'API_KEY_CREATED',
        resourceType: 'API_KEY',
        resourceId: record.id,
      },
    });

    // Full key is returned only once upon creation
    return { ...record, apiKey: fullKey };
  }

  async revokeApiKey(organizationId: string, actorId: string, keyId: string) {
    const key = await this.prisma.apiKey.findFirst({
      where: { id: keyId, organizationId, revokedAt: null },
    });
    if (!key) throw new NotFoundException('API key not found');

    await this.prisma.$transaction([
      this.prisma.apiKey.update({ where: { id: keyId }, data: { revokedAt: new Date() } }),
      this.prisma.auditLog.create({
        data: {
          organizationId,
          actorId,
          action: 'API_KEY_REVOKED',
          resourceType: 'API_KEY',
          resourceId: keyId,
        },
      }),
    ]);
  }

  listWebhooks(organizationId: string) {
    return this.prisma.webhook.findMany({
      where: { organizationId },
      select: { id: true, url: true, events: true, enabled: true, createdAt: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createWebhook(organizationId: string, dto: CreateWebhookDto) {
    const signingSecret = dto.secret ?? crypto.randomBytes(24).toString('hex');
    const secretHash = crypto.createHash('sha256').update(signingSecret).digest('hex');

    const hook = await this.prisma.webhook.create({
      data: {
        organizationId,
        url: dto.url,
        events: dto.events,
        secretEncrypted: secretHash,
      },
      select: { id: true, url: true, events: true, enabled: true, createdAt: true },
    });

    return { ...hook, signingSecret };
  }
}
