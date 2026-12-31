import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import * as crypto from 'crypto';
import * as fs from 'fs';
import * as path from 'path';
import { EventStatus, PermissionAction, Prisma } from '@prisma/client';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../prisma/prisma.service';
import { PermissionEvaluatorService } from '../rbac/permission-evaluator.service';
import { AddIncidentCommentDto, IngestDetectionDto, QueryEventsDto, UpdateEventStatusDto } from './events.dto';
import { EventsGateway } from './events.gateway';

@Injectable()
export class EventsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly permissionEvaluator: PermissionEvaluatorService,
    private readonly notificationsService: NotificationsService,
    private readonly eventsGateway: EventsGateway,
  ) {}

  async ingestDetection(organizationId: string, dto: IngestDetectionDto) {
    const camera = await this.prisma.camera.findFirst({
      where: { id: dto.cameraId, organizationId, deletedAt: null },
      select: { id: true, siteId: true, name: true },
    });
    if (!camera) throw new NotFoundException('Camera not found in organization');

    const incidentCode = `INC-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const safeMetadata: Record<string, unknown> = { ...(dto.metadata ?? {}) };
    if (dto.snapshotBase64 && dto.snapshotBase64.length <= 600_000) {
      safeMetadata.snapshotBase64 = dto.snapshotBase64;
    }

    const event = await this.prisma.detectionEvent.create({
      data: {
        organizationId,
        siteId: camera.siteId,
        cameraId: dto.cameraId,
        modelId: dto.modelId,
        incidentCode,
        eventType: dto.eventType,
        severity: dto.severity,
        confidence: dto.confidence,
        metadata: safeMetadata as Prisma.InputJsonValue,
        occurredAt: dto.occurredAt ? new Date(dto.occurredAt) : new Date(),
        ...(dto.snapshotKeyRaw && dto.snapshotKeyAnnotated
          ? {
              snapshots: {
                create: {
                  storageKeyRaw: dto.snapshotKeyRaw,
                  storageKeyAnnotated: dto.snapshotKeyAnnotated,
                },
              },
            }
          : dto.snapshotBase64
            ? {
                snapshots: {
                  create: {
                    storageKeyRaw: `${incidentCode}_raw.jpg`,
                    storageKeyAnnotated: `${incidentCode}_annotated.jpg`,
                  },
                },
              }
            : {}),
      },
      include: {
        camera: { select: { id: true, name: true } },
        snapshots: true,
      },
    });

    await this.notificationsService.dispatchForEvent(event);
    await this.eventsGateway.emitEventToAuthorizedClients(
      'event.created',
      organizationId,
      event.cameraId,
      event as unknown as Record<string, unknown>,
    );

    return event;
  }

  async listEvents(organizationId: string, userId: string, query: QueryEventsDto) {
    const events = await this.prisma.detectionEvent.findMany({
      where: {
        organizationId,
        ...(query.cameraId ? { cameraId: query.cameraId } : {}),
        ...(query.siteId ? { siteId: query.siteId } : {}),
        ...(query.severity ? { severity: query.severity } : {}),
        ...(query.status ? { status: query.status } : {}),
        ...(query.eventType ? { eventType: query.eventType } : {}),
        ...(query.from || query.to
          ? {
              occurredAt: {
                ...(query.from ? { gte: new Date(query.from) } : {}),
                ...(query.to ? { lte: new Date(query.to) } : {}),
              },
            }
          : {}),
      },
      include: {
        camera: { select: { id: true, name: true } },
        site: { select: { id: true, name: true } },
        model: { select: { id: true, name: true, slug: true } },
        snapshots: true,
      },
      orderBy: { occurredAt: 'desc' },
      take: 100,
    });

    // Enforce per-camera VIEW_EVENTS permissions
    const permCache = new Map<string, boolean>();
    const authorized = [];
    for (const evt of events) {
      let allowed = permCache.get(evt.cameraId);
      if (allowed === undefined) {
        allowed = await this.permissionEvaluator.hasPermission({
          userId,
          organizationId,
          cameraId: evt.cameraId,
          siteId: evt.siteId,
          action: PermissionAction.VIEW_EVENTS,
        });
        permCache.set(evt.cameraId, allowed);
      }
      if (allowed) authorized.push(evt);
    }

    return authorized;
  }

  async getEvent(organizationId: string, userId: string, eventId: string) {
    const event = await this.prisma.detectionEvent.findFirst({
      where: { id: eventId, organizationId },
      include: {
        camera: { select: { id: true, name: true } },
        site: { select: { id: true, name: true } },
        model: { select: { id: true, name: true, slug: true } },
        snapshots: true,
        recordings: true,
        notifications: true,
      },
    });
    if (!event) throw new NotFoundException('Event not found');

    const allowed = await this.permissionEvaluator.hasPermission({
      userId,
      organizationId,
      cameraId: event.cameraId,
      siteId: event.siteId,
      action: PermissionAction.VIEW_EVENTS,
    });
    if (!allowed) throw new ForbiddenException('Insufficient permissions to view this camera event');

    return event;
  }

  async getEventSnapshotPath(organizationId: string, userId: string, eventId: string): Promise<string> {
    const event = await this.getEvent(organizationId, userId, eventId);
    const snap = event.snapshots[0];
    if (!snap) {
      throw new NotFoundException('No snapshot recorded for this event');
    }

    const rawKey = snap.storageKeyAnnotated || snap.storageKeyRaw;
    const filename = path.basename(rawKey);
    const candidateDirs = [
      path.resolve(process.cwd(), 'snapshots'),
      path.resolve(process.cwd(), '../../snapshots'),
      path.resolve(process.cwd(), '../../services/ai-engine/snapshots'),
    ];

    for (const dir of candidateDirs) {
      const fullPath = path.join(dir, filename);
      if (fs.existsSync(fullPath)) {
        return fullPath;
      }
    }

    throw new NotFoundException('Snapshot file not found on storage');
  }

  async getEventSnapshotBuffer(organizationId: string, userId: string, eventId: string): Promise<Buffer> {
    const event = await this.getEvent(organizationId, userId, eventId);
    const snap = event.snapshots[0];
    if (snap) {
      const rawKey = snap.storageKeyAnnotated || snap.storageKeyRaw;
      const filename = path.basename(rawKey);
      const candidateDirs = [
        path.resolve(process.cwd(), 'snapshots'),
        path.resolve(process.cwd(), '../../snapshots'),
        path.resolve(process.cwd(), '../../services/ai-engine/snapshots'),
      ];
      for (const dir of candidateDirs) {
        const fullPath = path.join(dir, filename);
        if (fs.existsSync(fullPath)) {
          return fs.readFileSync(fullPath);
        }
      }
    }

    const meta = event.metadata as Record<string, unknown> | null;
    const b64 = typeof meta?.snapshotBase64 === 'string' ? meta.snapshotBase64 : '';
    if (b64) {
      return Buffer.from(b64, 'base64');
    }

    throw new NotFoundException('Snapshot file not found on storage');
  }

  async updateStatus(
    organizationId: string,
    actorId: string,
    eventId: string,
    dto: UpdateEventStatusDto,
  ) {
    const existing = await this.prisma.detectionEvent.findFirst({
      where: { id: eventId, organizationId },
    });
    if (!existing) throw new NotFoundException('Event not found');

    const allowed = await this.permissionEvaluator.hasPermission({
      userId: actorId,
      organizationId,
      cameraId: existing.cameraId,
      siteId: existing.siteId,
      action: PermissionAction.VIEW_EVENTS,
    });
    if (!allowed) throw new ForbiddenException('Insufficient permissions to update this camera event');

    const isAck = dto.status === EventStatus.ACKNOWLEDGED && !existing.acknowledgedAt;

    const updated = await this.prisma.detectionEvent.update({
      where: { id: eventId },
      data: {
        status: dto.status,
        assignedTo: dto.assignedTo ?? existing.assignedTo,
        ...(isAck ? { acknowledgedBy: actorId, acknowledgedAt: new Date() } : {}),
      },
      include: {
        camera: { select: { id: true, name: true } },
        site: { select: { id: true, name: true } },
      },
    });

    await this.prisma.auditLog.create({
      data: {
        organizationId,
        actorId,
        action: 'EVENT_STATUS_UPDATED',
        resourceType: 'DETECTION_EVENT',
        resourceId: eventId,
        metadata: { previousStatus: existing.status, newStatus: dto.status },
      },
    });

    await this.eventsGateway.emitEventToAuthorizedClients(
      'event.updated',
      organizationId,
      updated.cameraId,
      updated as unknown as Record<string, unknown>,
    );

    return updated;
  }

  listFalsePositivesForTraining(limit = 200) {
    return this.prisma.detectionEvent.findMany({
      where: { status: EventStatus.FALSE_POSITIVE },
      select: {
        id: true,
        organizationId: true,
        cameraId: true,
        eventType: true,
        confidence: true,
        occurredAt: true,
        snapshots: { select: { storageKeyRaw: true } },
      },
      orderBy: { occurredAt: 'desc' },
      take: Math.min(limit, 500),
    });
  }

  async listIncidentComments(organizationId: string, userId: string, eventId: string) {
    await this.getEvent(organizationId, userId, eventId);
    const prismaAny = this.prisma as unknown as Record<string, any>;
    if (prismaAny.incidentComment?.findMany) {
      return prismaAny.incidentComment.findMany({
        where: { organizationId, eventId },
        orderBy: { createdAt: 'asc' },
      });
    }
    return this.prisma.$queryRawUnsafe(
      `SELECT id, organization_id as "organizationId", event_id as "eventId", author_id as "authorId", author_name as "authorName", comment, action_type as "actionType", created_at as "createdAt" FROM incident_comments WHERE organization_id = $1 AND event_id = $2 ORDER BY created_at ASC`,
      organizationId,
      eventId,
    );
  }

  async addIncidentComment(
    organizationId: string,
    userId: string,
    authorName: string,
    eventId: string,
    dto: AddIncidentCommentDto,
  ) {
    await this.getEvent(organizationId, userId, eventId);
    const prismaAny = this.prisma as unknown as Record<string, any>;
    let created: unknown;
    if (prismaAny.incidentComment?.create) {
      created = await prismaAny.incidentComment.create({
        data: {
          organizationId,
          eventId,
          authorId: userId,
          authorName,
          comment: dto.comment,
          actionType: dto.actionType ?? 'COMMENT',
        },
      });
    } else {
      await this.prisma.$executeRawUnsafe(
        `INSERT INTO incident_comments (id, organization_id, event_id, author_id, author_name, comment, action_type, created_at) VALUES (gen_random_uuid(), $1, $2, $3, $4, $5, $6, NOW())`,
        organizationId,
        eventId,
        userId,
        authorName,
        dto.comment,
        dto.actionType ?? 'COMMENT',
      );
      created = { eventId, authorName, comment: dto.comment, actionType: dto.actionType ?? 'COMMENT' };
    }

    await this.prisma.auditLog.create({
      data: {
        organizationId,
        actorId: userId,
        action: 'INCIDENT_COMMENT_ADDED',
        resourceType: 'DETECTION_EVENT',
        resourceId: eventId,
        metadata: { actionType: dto.actionType ?? 'COMMENT' },
      },
    });

    return created;
  }
}
