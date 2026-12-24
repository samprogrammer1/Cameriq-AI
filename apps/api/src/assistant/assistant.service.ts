import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PermissionAction } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { PermissionEvaluatorService } from '../rbac/permission-evaluator.service';
import { AssistantChatDto, GenerateReportDto, NaturalSearchDto } from './assistant.dto';

@Injectable()
export class AssistantService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly permissionEvaluator: PermissionEvaluatorService,
    private readonly configService: ConfigService,
  ) {}

  async getAuthorizedCameraIds(organizationId: string, userId: string): Promise<string[]> {
    const cameras = await this.prisma.camera.findMany({
      where: { organizationId, deletedAt: null },
      select: { id: true, siteId: true },
    });

    const authorized: string[] = [];
    for (const cam of cameras) {
      const allowed = await this.permissionEvaluator.hasPermission({
        userId,
        organizationId,
        cameraId: cam.id,
        siteId: cam.siteId,
        action: PermissionAction.VIEW_EVENTS,
      });
      if (allowed) authorized.push(cam.id);
    }
    return authorized;
  }

  async chat(organizationId: string, userId: string, dto: AssistantChatDto) {
    const authorizedCameraIds = await this.getAuthorizedCameraIds(organizationId, userId);

    const events = authorizedCameraIds.length
      ? await this.prisma.detectionEvent.findMany({
          where: { organizationId, cameraId: { in: authorizedCameraIds } },
          select: {
            id: true,
            cameraId: true,
            eventType: true,
            severity: true,
            confidence: true,
            status: true,
            occurredAt: true,
          },
          orderBy: { occurredAt: 'desc' },
          take: 50,
        })
      : [];

    const conversation = dto.conversationId
      ? await this.prisma.aiConversation.findFirst({
          where: { id: dto.conversationId, organizationId, userId },
        })
      : await this.prisma.aiConversation.create({
          data: { organizationId, userId, title: dto.message.slice(0, 60) },
        });

    const convId =
      conversation?.id ??
      (await this.prisma.aiConversation.create({
        data: { organizationId, userId, title: dto.message.slice(0, 60) },
      })).id;

    await this.prisma.aiMessage.create({
      data: { conversationId: convId, role: 'USER', content: dto.message },
    });

    const aiEngineUrl = this.configService.get<string>('AI_ENGINE_URL', 'http://localhost:8000');
    let answer = `Verified Summary: Found ${events.length} event(s) across ${authorizedCameraIds.length} authorized camera(s).`;
    let provider = 'control_plane_fallback';
    let citations = events.slice(0, 5).map((e) => e.id);

    try {
      const res = await fetch(`${aiEngineUrl}/api/v1/assistant/query`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          organization_id: organizationId,
          user_id: userId,
          query: dto.message,
          authorized_camera_ids: authorizedCameraIds,
          verified_events: events.map((e) => ({
            id: e.id,
            camera_id: e.cameraId,
            event_type: e.eventType,
            severity: e.severity,
            confidence: e.confidence,
            occurred_at: e.occurredAt.toISOString(),
          })),
        }),
        signal: AbortSignal.timeout(4000),
      });
      if (res.ok) {
        const data = (await res.json()) as {
          answer: string;
          provider: string;
          citations: string[];
        };
        answer = data.answer;
        provider = data.provider;
        citations = data.citations;
      }
    } catch {
      // Fallback already populated from verified PostgreSQL counts
    }

    await this.prisma.aiMessage.create({
      data: { conversationId: convId, role: 'ASSISTANT', content: answer, citations },
    });

    return {
      conversationId: convId,
      answer,
      provider,
      scopedCameraCount: authorizedCameraIds.length,
      verifiedEventCount: events.length,
      citations,
    };
  }

  async naturalSearch(organizationId: string, userId: string, dto: NaturalSearchDto) {
    const authorizedCameraIds = await this.getAuthorizedCameraIds(organizationId, userId);
    if (authorizedCameraIds.length === 0) {
      return { query: dto.query, matches: [] };
    }

    const keywords = dto.query
      .toLowerCase()
      .split(/\s+/)
      .filter((w) => w.length > 2);

    const events = await this.prisma.detectionEvent.findMany({
      where: {
        organizationId,
        cameraId: { in: authorizedCameraIds },
        ...(dto.from || dto.to
          ? {
              occurredAt: {
                ...(dto.from ? { gte: new Date(dto.from) } : {}),
                ...(dto.to ? { lte: new Date(dto.to) } : {}),
              },
            }
          : {}),
      },
      include: { camera: { select: { id: true, name: true } } },
      orderBy: { occurredAt: 'desc' },
      take: 100,
    });

    const matches = events.filter((e) => {
      if (keywords.length === 0) return true;
      const hay = `${e.eventType} ${e.severity} ${e.camera?.name ?? ''}`.toLowerCase();
      return keywords.some((kw) => hay.includes(kw));
    });

    return { query: dto.query, count: matches.length, matches };
  }

  async generateReport(organizationId: string, userId: string, dto: GenerateReportDto) {
    const authorizedCameraIds = await this.getAuthorizedCameraIds(organizationId, userId);
    const events = authorizedCameraIds.length
      ? await this.prisma.detectionEvent.findMany({
          where: {
            organizationId,
            cameraId: { in: authorizedCameraIds },
            ...(dto.siteId ? { siteId: dto.siteId } : {}),
          },
          include: { camera: { select: { id: true, name: true } } },
          orderBy: { occurredAt: 'desc' },
          take: 250,
        })
      : [];

    const criticalIncidents = events.filter((e) => e.severity === 'CRITICAL').length;
    const byCamera = new Map<string, number>();
    for (const e of events) {
      const name = e.camera?.name ?? e.cameraId;
      byCamera.set(name, (byCamera.get(name) ?? 0) + 1);
    }

    return {
      reportType: dto.reportType,
      generatedAt: new Date().toISOString(),
      verifiedMetrics: {
        totalEvents: events.length,
        criticalIncidents,
        authorizedCamerasCount: authorizedCameraIds.length,
        cameraBreakdown: Array.from(byCamera.entries()).map(([cameraName, count]) => ({
          cameraName,
          count,
        })),
      },
      aiSummary: {
        isAiGenerated: true,
        text: `Report (${dto.reportType}): ${events.length} verified detection(s) and ${criticalIncidents} critical incident(s) across ${authorizedCameraIds.length} authorized camera(s).`,
      },
    };
  }
}
