import { EventSeverity } from '@prisma/client';
import { RuleEvaluatorService } from './rule-evaluator.service';

describe('RuleEvaluatorService', () => {
  const evaluator = new RuleEvaluatorService();
  const baseCtx = {
    cameraId: 'cam-1',
    eventType: 'person_detected',
    severity: EventSeverity.HIGH,
    confidence: 0.88,
    occurredAt: new Date('2026-12-22T23:15:00.000Z'),
  };

  it('evaluates nested AND conditions including overnight timeRange', () => {
    const matched = evaluator.evaluate(
      {
        operator: 'AND',
        conditions: [
          { field: 'cameraId', value: 'cam-1' },
          { field: 'eventType', value: 'person_detected' },
          { field: 'minConfidence', value: 0.75 },
          { field: 'timeRange', value: '22:00-06:00' },
        ],
      },
      baseCtx,
    );
    expect(matched).toBe(true);
  });

  it('returns false when confidence is below threshold', () => {
    const matched = evaluator.evaluate(
      {
        operator: 'AND',
        conditions: [{ field: 'minConfidence', value: 0.95 }],
      },
      baseCtx,
    );
    expect(matched).toBe(false);
  });

  it('evaluates OR conditions properly', () => {
    const matched = evaluator.evaluate(
      {
        operator: 'OR',
        conditions: [
          { field: 'cameraId', value: 'cam-other' },
          { field: 'severity', value: EventSeverity.HIGH },
        ],
      },
      baseCtx,
    );
    expect(matched).toBe(true);
  });
});
