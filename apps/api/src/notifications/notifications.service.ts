import { Injectable, Logger } from '@nestjs/common';
import {
  DetectionEvent,
  NotificationChannel,
  NotificationStatus,
  Prisma,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateNotificationRuleDto } from './notifications.dto';
import { RuleConditionNode, RuleEvaluatorService } from './rule-evaluator.service';

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly ruleEvaluator: RuleEvaluatorService,
  ) {}

  listRules(organizationId: string) {
    return this.prisma.notificationRule.findMany({
      where: { organizationId },
      orderBy: { createdAt: 'desc' },
    });
  }

  createRule(organizationId: string, actorId: string, dto: CreateNotificationRuleDto) {
    return this.prisma.notificationRule.create({
      data: {
        organizationId,
        name: dto.name,
        enabled: dto.enabled ?? true,
        conditionsJson: dto.conditionsJson as Prisma.InputJsonValue,
        actionsJson: dto.actions as unknown as Prisma.InputJsonValue,
        createdBy: actorId,
      },
    });
  }

  listLogs(organizationId: string, limit = 50) {
    return this.prisma.notification.findMany({
      where: { organizationId },
      include: {
        event: { select: { id: true, eventType: true, severity: true, cameraId: true } },
        rule: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: Math.min(limit, 200),
    });
  }

  async dispatchForEvent(event: DetectionEvent): Promise<void> {
    const rules = await this.prisma.notificationRule.findMany({
      where: { organizationId: event.organizationId, enabled: true },
    });

    for (const rule of rules) {
      const ast = rule.conditionsJson as unknown as RuleConditionNode;
      const matched = this.ruleEvaluator.evaluate(ast, {
        cameraId: event.cameraId,
        eventType: event.eventType,
        severity: event.severity,
        confidence: event.confidence,
        occurredAt: event.occurredAt,
      });

      if (!matched) continue;

      const actions = (rule.actionsJson as Array<{ channel: NotificationChannel; recipient: string }>) ?? [];
      for (const action of actions) {
        await this.deliverAction(event, rule.id, action.channel, action.recipient);
      }
    }
  }

  private async deliverAction(
    event: DetectionEvent,
    ruleId: string,
    channel: NotificationChannel,
    recipient: string,
  ): Promise<void> {
    let status: NotificationStatus = NotificationStatus.PENDING;
    let errorMessage: string | null = null;

    if (channel === NotificationChannel.IN_APP || channel === NotificationChannel.WS) {
      status = NotificationStatus.SENT;
    } else if (channel === NotificationChannel.WEBHOOK) {
      try {
        const res = await fetch(recipient, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            eventId: event.id,
            cameraId: event.cameraId,
            eventType: event.eventType,
            severity: event.severity,
            confidence: event.confidence,
            occurredAt: event.occurredAt.toISOString(),
          }),
          signal: AbortSignal.timeout(4000),
        });
        status = res.ok ? NotificationStatus.SENT : NotificationStatus.FAILED;
        if (!res.ok) errorMessage = `Webhook returned HTTP ${res.status}`;
      } catch (err) {
        status = NotificationStatus.FAILED;
        errorMessage = err instanceof Error ? err.message : 'Webhook delivery failed';
      }
    } else {
      // External Email / WhatsApp / SMS require configured provider credentials
      status = NotificationStatus.FAILED;
      errorMessage = `Provider credentials not configured for channel ${channel}`;
      this.logger.warn(`Skipped ${channel} delivery to ${recipient}: provider not configured`);
    }

    await this.prisma.notification.create({
      data: {
        organizationId: event.organizationId,
        eventId: event.id,
        ruleId,
        channel,
        recipient,
        status,
        attempts: 1,
        errorMessage,
        sentAt: status === NotificationStatus.SENT ? new Date() : null,
      },
    });
  }
}
