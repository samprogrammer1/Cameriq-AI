import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { CameraType, PermissionAction, StreamStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { PermissionEvaluatorService } from '../rbac/permission-evaluator.service';
import { OnvifDiscoveryAdapter, RtspConnectorAdapter } from './camera-connector.adapter';
import {
  AssignCameraPermissionDto,
  BulkCreateCamerasDto,
  BulkNvrImportDto,
  CreateCameraDto,
  NvrBrand,
  UpdateCameraDto,
} from './cameras.dto';
import { CredentialCryptoService } from './credential-crypto.service';
import { MediaMtxService } from './mediamtx.service';
import { SsrfGuardService } from './ssrf-guard.service';

@Injectable()
export class CamerasService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cryptoService: CredentialCryptoService,
    private readonly ssrfGuard: SsrfGuardService,
    private readonly rtspConnector: RtspConnectorAdapter,
    private readonly onvifDiscovery: OnvifDiscoveryAdapter,
    private readonly mediaMtx: MediaMtxService,
    private readonly permissionEvaluator: PermissionEvaluatorService,
    private readonly configService: ConfigService,
  ) {}

  async createCamera(organizationId: string, actorId: string, dto: CreateCameraDto) {
    const site = await this.prisma.site.findFirst({
      where: { id: dto.siteId, organizationId, deletedAt: null },
    });
    if (!site) {
      throw new NotFoundException('Site not found in organization');
    }

    const sub = await this.prisma.subscription.findFirst({
      where: { organizationId },
      orderBy: { createdAt: 'desc' },
    });
    if (sub) {
      const currentCount = await this.prisma.camera.count({
        where: { organizationId, deletedAt: null },
      });
      if (currentCount >= sub.maxCameras) {
        throw new ForbiddenException(
          `Camera capacity limit reached (${sub.maxCameras} cameras allowed on your plan).`,
        );
      }
    }

    const parsedUrl = await this.ssrfGuard.validateCameraUrl(dto.rtspUrl);
    const encrypted = this.cryptoService.encrypt(dto.rtspUrl, dto.username, dto.password);

    const camera = await this.prisma.$transaction(async (tx) => {
      const created = await tx.camera.create({
        data: {
          organizationId,
          siteId: dto.siteId,
          buildingId: dto.buildingId,
          floor: dto.floor,
          locationLabel: dto.locationLabel,
          name: dto.name,
          cameraType: dto.cameraType,
          ipAddress: parsedUrl.hostname.replace(/^\[|\]$/g, ''),
          resolution: dto.resolution,
          fps: dto.fps,
          streamStatus: StreamStatus.CONNECTING,
        },
        include: { site: { select: { id: true, name: true } } },
      });

      await tx.cameraCredential.create({
        data: {
          cameraId: created.id,
          encryptedRtspUrl: encrypted.encryptedRtspUrl,
          encryptedUsername: encrypted.encryptedUsername,
          encryptedPassword: encrypted.encryptedPassword,
          keyVersion: encrypted.keyVersion,
          iv: encrypted.iv,
          authTag: encrypted.authTag,
        },
      });

      await tx.auditLog.create({
        data: {
          organizationId,
          actorId,
          action: 'CAMERA_REGISTERED',
          resourceType: 'CAMERA',
          resourceId: created.id,
          metadata: { cameraType: dto.cameraType, siteId: dto.siteId },
        },
      });

      return created;
    });

    return {
      ...camera,
      maskedRtspUrl: this.cryptoService.maskUrl(dto.rtspUrl),
    };
  }

  async listCameras(organizationId: string, userId: string) {
    const cameras = await this.prisma.camera.findMany({
      where: { organizationId, deletedAt: null },
      include: {
        site: { select: { id: true, name: true } },
        credentials: { select: { encryptedRtspUrl: true, iv: true, authTag: true } },
        aiConfigs: {
          where: { enabled: true },
          include: { model: { select: { slug: true, name: true } } },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    const authorized: Array<Record<string, unknown>> = [];
    for (const cam of cameras) {
      const canView = await this.permissionEvaluator.hasPermission({
        userId,
        organizationId,
        cameraId: cam.id,
        siteId: cam.siteId,
        action: PermissionAction.VIEW_LIVE,
      });
      if (!canView) continue;

      let maskedRtspUrl = 'rtsp://***';
      if (cam.credentials) {
        try {
          const decrypted = this.cryptoService.decrypt(cam.credentials);
          maskedRtspUrl = this.cryptoService.maskUrl(decrypted.rtspUrl);
        } catch {
          maskedRtspUrl = 'rtsp://***';
        }
      }

      const { credentials: _omit, ...safeCamera } = cam;
      authorized.push({ ...safeCamera, maskedRtspUrl });
    }

    return authorized;
  }

  async getCamera(organizationId: string, cameraId: string) {
    const cam = await this.prisma.camera.findFirst({
      where: { id: cameraId, organizationId, deletedAt: null },
      include: {
        site: { select: { id: true, name: true } },
        credentials: { select: { encryptedRtspUrl: true, iv: true, authTag: true } },
        aiConfigs: { include: { model: { select: { id: true, slug: true, name: true, category: true } } } },
      },
    });
    if (!cam) {
      throw new NotFoundException('Camera not found');
    }

    let maskedRtspUrl = 'rtsp://***';
    if (cam.credentials) {
      const decrypted = this.cryptoService.decrypt(cam.credentials);
      maskedRtspUrl = this.cryptoService.maskUrl(decrypted.rtspUrl);
    }

    const { credentials: _omit, ...safeCamera } = cam;
    return { ...safeCamera, maskedRtspUrl };
  }

  async updateCamera(organizationId: string, cameraId: string, dto: UpdateCameraDto) {
    const cam = await this.prisma.camera.findFirst({
      where: { id: cameraId, organizationId, deletedAt: null },
    });
    if (!cam) throw new NotFoundException('Camera not found');

    return this.prisma.camera.update({
      where: { id: cameraId },
      data: dto,
    });
  }

  async deleteCamera(organizationId: string, actorId: string, cameraId: string) {
    const cam = await this.prisma.camera.findFirst({
      where: { id: cameraId, organizationId, deletedAt: null },
    });
    if (!cam) throw new NotFoundException('Camera not found');

    await this.prisma.$transaction([
      this.prisma.camera.update({
        where: { id: cameraId },
        data: { deletedAt: new Date(), streamStatus: StreamStatus.OFFLINE },
      }),
      this.prisma.auditLog.create({
        data: {
          organizationId,
          actorId,
          action: 'CAMERA_DELETED',
          resourceType: 'CAMERA',
          resourceId: cameraId,
        },
      }),
    ]);
  }

  private isCloudRuntime(): boolean {
    const mode = this.configService.get<string>('DEPLOYMENT_MODE', 'SELF_HOSTED');
    return Boolean(
      process.env.FLY_APP_NAME ||
        process.env.RAILWAY_ENVIRONMENT ||
        process.env.RENDER ||
        mode === 'CLOUD' ||
        mode === 'HYBRID',
    );
  }

  private isEdgeLocalUrl(rawUrl: string): boolean {
    try {
      const host = new URL(rawUrl).hostname.toLowerCase();
      if (
        host === 'localhost' ||
        host === '::1' ||
        host.endsWith('.local') ||
        host.startsWith('127.') ||
        host.startsWith('10.') ||
        host.startsWith('192.168.')
      ) {
        return true;
      }
      const match = host.match(/^172\.(\d+)\./);
      if (match) {
        const secondOctet = Number(match[1]);
        return secondOctet >= 16 && secondOctet <= 31;
      }
      return false;
    } catch {
      return false;
    }
  }

  async testConnection(organizationId: string, cameraId: string) {
    const cam = await this.prisma.camera.findFirst({
      where: { id: cameraId, organizationId, deletedAt: null },
      include: { credentials: true },
    });
    if (!cam || !cam.credentials) {
      throw new NotFoundException('Camera or credentials not found');
    }

    const { rtspUrl } = this.cryptoService.decrypt(cam.credentials);
    await this.ssrfGuard.validateCameraUrl(rtspUrl);

    if (this.isCloudRuntime() && this.isEdgeLocalUrl(rtspUrl)) {
      const recentlySeen =
        Boolean(cam.lastSeenAt) && Date.now() - cam.lastSeenAt!.getTime() < 90_000;
      if (recentlySeen && cam.streamStatus !== StreamStatus.ONLINE) {
        await this.prisma.camera.update({
          where: { id: cameraId },
          data: { streamStatus: StreamStatus.ONLINE },
        });
      }
      return {
        reachable: recentlySeen || cam.streamStatus === StreamStatus.ONLINE,
        latencyMs: 0,
        message: recentlySeen
          ? 'Verified via Factory PC AI Engine heartbeat'
          : 'Local/LAN camera — status is synced automatically by the Factory PC AI Engine.',
      };
    }

    const result = await this.rtspConnector.testConnection(rtspUrl);

    await this.prisma.camera.update({
      where: { id: cameraId },
      data: {
        streamStatus: result.reachable ? StreamStatus.ONLINE : StreamStatus.OFFLINE,
        lastSeenAt: result.reachable ? new Date() : cam.lastSeenAt,
      },
    });

    return result;
  }

  async discoverOnvif() {
    const mode = this.configService.get<string>('DEPLOYMENT_MODE', 'SELF_HOSTED');
    if (mode === 'CLOUD') {
      throw new BadRequestException(
        'LAN ONVIF discovery is only available in SELF_HOSTED or HYBRID edge deployments',
      );
    }
    const devices = await this.onvifDiscovery.discover();
    return { count: devices.length, devices };
  }

  async issueStreamToken(organizationId: string, userId: string, cameraId: string) {
    const cam = await this.prisma.camera.findFirst({
      where: { id: cameraId, organizationId, deletedAt: null },
      include: { credentials: true },
    });
    if (!cam) throw new NotFoundException('Camera not found');

    let rtspUrl: string | undefined;
    if (cam.credentials) {
      try {
        const creds = this.cryptoService.decrypt(cam.credentials);
        rtspUrl = this.cryptoService.withAuth(creds.rtspUrl, creds.username, creds.password);
      } catch {
        rtspUrl = undefined;
      }
    }

    return this.mediaMtx.issueStreamToken(cameraId, organizationId, userId, rtspUrl);
  }

  async assignPermission(
    organizationId: string,
    actorId: string,
    cameraId: string,
    dto: AssignCameraPermissionDto,
  ) {
    const [cam, user, perm] = await Promise.all([
      this.prisma.camera.findFirst({ where: { id: cameraId, organizationId, deletedAt: null } }),
      this.prisma.user.findFirst({ where: { id: dto.userId, organizationId, deletedAt: null } }),
      this.prisma.permission.findFirst({ where: { action: dto.action } }),
    ]);

    if (!cam) throw new NotFoundException('Camera not found');
    if (!user) throw new NotFoundException('User not found in organization');
    if (!perm) throw new NotFoundException('Permission action not found');

    if (dto.isEmergency && !dto.reason) {
      throw new BadRequestException('Emergency access grants require a written reason');
    }

    const record = await this.prisma.cameraPermission.create({
      data: {
        organizationId,
        userId: dto.userId,
        cameraId,
        permissionId: perm.id,
        effect: dto.effect,
        expiresAt: dto.expiresAt ? new Date(dto.expiresAt) : null,
        scheduleCron: dto.scheduleCron,
        isEmergency: dto.isEmergency ?? false,
        grantedBy: actorId,
        reason: dto.reason,
      },
    });

    await this.prisma.auditLog.create({
      data: {
        organizationId,
        actorId,
        action: dto.isEmergency ? 'EMERGENCY_PERMISSION_GRANTED' : 'CAMERA_PERMISSION_ASSIGNED',
        resourceType: 'CAMERA',
        resourceId: cameraId,
        metadata: {
          targetUserId: dto.userId,
          permissionAction: dto.action,
          effect: dto.effect,
          expiresAt: dto.expiresAt ?? null,
        },
      },
    });

    return record;
  }

  async bulkCreateCameras(organizationId: string, actorId: string, dto: BulkCreateCamerasDto) {
    const created: Array<{ id: string; name: string; maskedRtspUrl: string }> = [];
    const failed: Array<{ name: string; error: string }> = [];

    for (const item of dto.cameras) {
      try {
        const cam = await this.createCamera(organizationId, actorId, {
          name: item.name,
          siteId: dto.siteId,
          cameraType: item.cameraType ?? CameraType.RTSP,
          rtspUrl: item.rtspUrl,
          username: item.username,
          password: item.password,
          locationLabel: item.locationLabel,
        });
        created.push({ id: cam.id, name: cam.name, maskedRtspUrl: cam.maskedRtspUrl });
      } catch (err) {
        failed.push({
          name: item.name,
          error: err instanceof Error ? err.message : 'Registration failed',
        });
      }
    }

    return { createdCount: created.length, failedCount: failed.length, created, failed };
  }

  async bulkImportNvrChannels(organizationId: string, actorId: string, dto: BulkNvrImportDto) {
    if (dto.endChannel < dto.startChannel) {
      throw new BadRequestException('endChannel must be greater than or equal to startChannel');
    }

    const port = dto.port ?? 554;
    const sub = dto.useSubStream ?? true;
    const cameras = [];

    for (let ch = dto.startChannel; ch <= dto.endChannel; ch++) {
      const rtspUrl = this.buildNvrChannelUrl(dto.brand, dto.host, port, ch, sub, dto.username, dto.password);
      cameras.push({
        name: `${dto.namePrefix} - CH ${String(ch).padStart(2, '0')}`,
        rtspUrl,
        cameraType: CameraType.NVR_CHANNEL,
        username: dto.username,
        password: dto.password,
        locationLabel: `Channel ${ch}`,
      });
    }

    return this.bulkCreateCameras(organizationId, actorId, {
      siteId: dto.siteId,
      cameras,
    });
  }

  private buildNvrChannelUrl(
    brand: NvrBrand,
    host: string,
    port: number,
    channel: number,
    useSubStream: boolean,
    username?: string,
    password?: string,
  ): string {
    const auth =
      username && password
        ? `${encodeURIComponent(username)}:${encodeURIComponent(password)}@`
        : username
          ? `${encodeURIComponent(username)}@`
          : '';

    switch (brand) {
      case NvrBrand.HIKVISION: {
        const streamCode = `${channel}0${useSubStream ? 2 : 1}`;
        return `rtsp://${auth}${host}:${port}/Streaming/Channels/${streamCode}`;
      }
      case NvrBrand.DAHUA:
      case NvrBrand.CP_PLUS: {
        const subtype = useSubStream ? 1 : 0;
        return `rtsp://${auth}${host}:${port}/cam/realmonitor?channel=${channel}&subtype=${subtype}`;
      }
      case NvrBrand.UNIVIEW: {
        const stream = useSubStream ? 'sub' : 'main';
        return `rtsp://${auth}${host}:${port}/unicast/c${channel}/s${stream === 'main' ? 0 : 1}/live`;
      }
      default:
        return `rtsp://${auth}${host}:${port}/ch${channel}/${useSubStream ? 'sub' : 'main'}`;
    }
  }
}
