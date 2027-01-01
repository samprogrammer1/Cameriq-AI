import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { AiProcessingStatus, Prisma, StreamStatus } from '@prisma/client';
import { CredentialCryptoService } from '../cameras/credential-crypto.service';
import { PrismaService } from '../prisma/prisma.service';
import { UpsertCameraAiConfigDto } from './ai-models.dto';

@Injectable()
export class AiModelsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cryptoService: CredentialCryptoService,
  ) {}

  async listModels(organizationId?: string) {
    const [models, entitlements, sub] = await Promise.all([
      this.prisma.aiModel.findMany({
        where: { isActive: true },
        include: {
          versions: {
            orderBy: { releasedAt: 'desc' },
            take: 1,
          },
        },
        orderBy: { name: 'asc' },
      }),
      organizationId
        ? this.prisma.organizationModelEntitlement.findMany({
            where: { organizationId },
          })
        : Promise.resolve([]),
      organizationId
        ? this.prisma.subscription.findFirst({
            where: { organizationId },
            orderBy: { createdAt: 'desc' },
          })
        : Promise.resolve(null),
    ]);

    if (!organizationId) {
      return models.map((m) => ({ ...m, entitled: true }));
    }

    if (entitlements.length > 0) {
      const enabledSet = new Set(entitlements.filter((e) => e.enabled).map((e) => e.modelId));
      return models.filter((m) => enabledSet.has(m.id)).map((m) => ({ ...m, entitled: true }));
    }

    if (sub?.planCode) {
      const plan = await this.prisma.subscriptionPlan.findUnique({ where: { code: sub.planCode } });
      if (plan) {
        const planSlugSet = new Set(plan.allowedModelSlugs);
        return models.filter((m) => planSlugSet.has(m.slug)).map((m) => ({ ...m, entitled: true }));
      }
    }

    return models.map((m) => ({ ...m, entitled: true }));
  }

  async getCameraAiConfig(organizationId: string, cameraId: string) {
    const camera = await this.prisma.camera.findFirst({
      where: { id: cameraId, organizationId, deletedAt: null },
      select: { id: true, name: true, aiStatus: true },
    });
    if (!camera) throw new NotFoundException('Camera not found');

    const [models, configs] = await Promise.all([
      this.listModels(organizationId),
      this.prisma.cameraAiConfig.findMany({
        where: { organizationId, cameraId },
      }),
    ]);

    const configByModel = new Map(configs.map((c) => [c.modelId, c]));

    return {
      camera,
      models: models.map((m) => ({
        model: m,
        entitled: m.entitled,
        config: configByModel.get(m.id) ?? {
          cameraId,
          modelId: m.id,
          enabled: false,
          confidenceThreshold: m.versions[0]?.defaultConfidence ?? 0.5,
          processingFps: 2,
          detectionZones: [],
          exclusionZones: [],
          scheduleJson: null,
          severityOverride: null,
          modelParams: {},
        },
      })),
    };
  }

  async upsertCameraAiConfig(
    organizationId: string,
    actorId: string,
    cameraId: string,
    modelId: string,
    dto: UpsertCameraAiConfigDto,
  ) {
    const [camera, model] = await Promise.all([
      this.prisma.camera.findFirst({ where: { id: cameraId, organizationId, deletedAt: null } }),
      this.prisma.aiModel.findFirst({ where: { id: modelId, isActive: true } }),
    ]);

    if (!camera) throw new NotFoundException('Camera not found');
    if (!model) throw new NotFoundException('AI model not found');

    if (dto.enabled) {
      const entCount = await this.prisma.organizationModelEntitlement.count({
        where: { organizationId },
      });
      if (entCount > 0) {
        const ent = await this.prisma.organizationModelEntitlement.findUnique({
          where: { organizationId_modelId: { organizationId, modelId } },
        });
        if (!ent || !ent.enabled) {
          throw new ForbiddenException(
            `AI model '${model.name}' is not included in your organization's package.`,
          );
        }
      }

      const sub = await this.prisma.subscription.findFirst({
        where: { organizationId },
        orderBy: { createdAt: 'desc' },
      });
      if (sub) {
        const existingConfig = await this.prisma.cameraAiConfig.findUnique({
          where: { cameraId_modelId: { cameraId, modelId } },
        });
        if (!existingConfig?.enabled) {
          const activeOnCam = await this.prisma.cameraAiConfig.count({
            where: { cameraId, enabled: true },
          });
          if (activeOnCam >= sub.maxAiModelsPerCam) {
            throw new ForbiddenException(
              `Camera AI model limit reached (${sub.maxAiModelsPerCam} active models per camera on your plan).`,
            );
          }
        }
      }
    }

    const config = await this.prisma.cameraAiConfig.upsert({
      where: { cameraId_modelId: { cameraId, modelId } },
      update: {
        enabled: dto.enabled,
        confidenceThreshold: dto.confidenceThreshold,
        processingFps: dto.processingFps,
        detectionZones: (dto.detectionZones ?? []) as unknown as Prisma.InputJsonValue,
        exclusionZones: (dto.exclusionZones ?? []) as unknown as Prisma.InputJsonValue,
        scheduleJson: dto.scheduleJson ? (dto.scheduleJson as Prisma.InputJsonValue) : Prisma.JsonNull,
        severityOverride: dto.severityOverride ?? null,
        modelParams: (dto.modelParams ?? {}) as Prisma.InputJsonValue,
      },
      create: {
        organizationId,
        cameraId,
        modelId,
        enabled: dto.enabled,
        confidenceThreshold: dto.confidenceThreshold,
        processingFps: dto.processingFps,
        detectionZones: (dto.detectionZones ?? []) as unknown as Prisma.InputJsonValue,
        exclusionZones: (dto.exclusionZones ?? []) as unknown as Prisma.InputJsonValue,
        scheduleJson: dto.scheduleJson ? (dto.scheduleJson as Prisma.InputJsonValue) : Prisma.JsonNull,
        severityOverride: dto.severityOverride ?? null,
        modelParams: (dto.modelParams ?? {}) as Prisma.InputJsonValue,
      },
    });

    const enabledCount = await this.prisma.cameraAiConfig.count({
      where: { cameraId, enabled: true },
    });

    await this.prisma.camera.update({
      where: { id: cameraId },
      data: {
        aiStatus: enabledCount > 0 ? AiProcessingStatus.ACTIVE : AiProcessingStatus.DISABLED,
      },
    });

    await this.prisma.auditLog.create({
      data: {
        organizationId,
        actorId,
        action: 'CAMERA_AI_CONFIG_UPDATED',
        resourceType: 'CAMERA',
        resourceId: cameraId,
        metadata: { modelId, enabled: dto.enabled, processingFps: dto.processingFps },
      },
    });

    return config;
  }

  async getActiveStreamsForWorker(organizationId?: string) {
    const cameras = await this.prisma.camera.findMany({
      where: {
        deletedAt: null,
        aiStatus: AiProcessingStatus.ACTIVE,
        organization: { deletedAt: null, accountStatus: { not: 'SUSPENDED' } },
        ...(organizationId ? { organizationId } : {}),
      },
      include: {
        credentials: true,
        aiConfigs: {
          where: { enabled: true },
          include: { model: true },
        },
        monitoringZones: { where: { enabled: true } },
        extinguishers: true,
      },
    });

    return cameras
      .filter((c) => c.credentials && c.aiConfigs.length > 0)
      .map((c) => {
        const creds = this.cryptoService.decrypt(c.credentials!);
        const rtspUrl = this.cryptoService.withAuth(
          creds.rtspUrl,
          creds.username,
          creds.password,
        );
        return {
          cameraId: c.id,
          organizationId: c.organizationId,
          cameraName: c.name,
          rtspUrl,
          configs: c.aiConfigs.map((cfg) => ({
            modelId: cfg.model.id,
            modelSlug: cfg.model.slug,
            confidenceThreshold: cfg.confidenceThreshold,
            processingFps: cfg.processingFps,
            detectionZones: cfg.detectionZones,
            exclusionZones: cfg.exclusionZones,
          })),
          monitoringZones: c.monitoringZones,
          extinguishers: c.extinguishers,
        };
      });
  }

  async syncWorkerHeartbeats(statuses: Array<{ cameraId: string; online: boolean }>) {
    if (!Array.isArray(statuses) || statuses.length === 0) {
      return { updated: 0 };
    }

    const onlineIds = [...new Set(statuses.filter((s) => s.cameraId && s.online).map((s) => s.cameraId))];
    const offlineIds = [...new Set(statuses.filter((s) => s.cameraId && !s.online).map((s) => s.cameraId))];

    const now = new Date();
    const ops: Promise<Prisma.BatchPayload>[] = [];

    if (onlineIds.length > 0) {
      ops.push(
        this.prisma.camera.updateMany({
          where: { id: { in: onlineIds }, deletedAt: null },
          data: { streamStatus: StreamStatus.ONLINE, lastSeenAt: now },
        }),
      );
    }

    if (offlineIds.length > 0) {
      ops.push(
        this.prisma.camera.updateMany({
          where: { id: { in: offlineIds }, deletedAt: null },
          data: { streamStatus: StreamStatus.OFFLINE },
        }),
      );
    }

    const results = await Promise.all(ops);
    const updated = results.reduce((sum, r) => sum + r.count, 0);
    return { updated };
  }
}
