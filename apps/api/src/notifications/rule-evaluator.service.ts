import { Injectable } from '@nestjs/common';
import { EventSeverity } from '@prisma/client';

export interface RuleConditionNode {
  operator?: 'AND' | 'OR';
  conditions?: RuleConditionNode[];
  field?: 'cameraId' | 'eventType' | 'severity' | 'minConfidence' | 'timeRange';
  value?: string | number;
}

export interface EvaluableEventContext {
  cameraId: string;
  eventType: string;
  severity: EventSeverity;
  confidence: number;
  occurredAt: Date;
}

@Injectable()
export class RuleEvaluatorService {
  evaluate(node: RuleConditionNode, ctx: EvaluableEventContext): boolean {
    if (node.conditions && node.conditions.length > 0) {
      const op = node.operator ?? 'AND';
      if (op === 'OR') {
        return node.conditions.some((child) => this.evaluate(child, ctx));
      }
      return node.conditions.every((child) => this.evaluate(child, ctx));
    }

    if (!node.field || node.value === undefined) {
      return false;
    }

    switch (node.field) {
      case 'cameraId':
        return ctx.cameraId === String(node.value);
      case 'eventType':
        return ctx.eventType.toLowerCase() === String(node.value).toLowerCase();
      case 'severity':
        return ctx.severity === String(node.value);
      case 'minConfidence':
        return ctx.confidence >= Number(node.value);
      case 'timeRange':
        return this.isWithinTimeRange(ctx.occurredAt, String(node.value));
      default:
        return false;
    }
  }

  private isWithinTimeRange(date: Date, rangeStr: string): boolean {
    const match = rangeStr.match(/^(\d{2}):(\d{2})-(\d{2}):(\d{2})$/);
    if (!match) return false;

    const startMin = Number(match[1]) * 60 + Number(match[2]);
    const endMin = Number(match[3]) * 60 + Number(match[4]);
    const curMin = date.getUTCHours() * 60 + date.getUTCMinutes();

    if (startMin <= endMin) {
      return curMin >= startMin && curMin <= endMin;
    }
    // Overnight window e.g. 22:00-06:00
    return curMin >= startMin || curMin <= endMin;
  }
}
