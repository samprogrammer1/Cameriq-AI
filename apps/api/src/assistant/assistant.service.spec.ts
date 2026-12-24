import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { PermissionEvaluatorService } from '../rbac/permission-evaluator.service';
import { AssistantService } from './assistant.service';
import { ReportType } from './assistant.dto';

describe('AssistantService', () => {
  let service: AssistantService;
  let prisma: {
    camera: { findMany: jest.Mock };
    detectionEvent: { findMany: jest.Mock };
    aiConversation: { create: jest.Mock; findFirst: jest.Mock };
    aiMessage: { create: jest.Mock };
  };
  let permissionEvaluator: { hasPermission: jest.Mock };

  beforeEach(() => {
    prisma = {
      camera: { findMany: jest.fn() },
      detectionEvent: { findMany: jest.fn() },
      aiConversation: {
        create: jest.fn().mockResolvedValue({ id: 'conv-1' }),
        findFirst: jest.fn(),
      },
      aiMessage: { create: jest.fn() },
    };
    permissionEvaluator = { hasPermission: jest.fn() };

    service = new AssistantService(
      prisma as unknown as PrismaService,
      permissionEvaluator as unknown as PermissionEvaluatorService,
      { get: jest.fn().mockReturnValue('http://127.0.0.1:59999') } as unknown as ConfigService,
    );
  });

  it('scopes naturalSearch strictly to authorized cameras', async () => {
    prisma.camera.findMany.mockResolvedValue([
      { id: 'cam-1', siteId: 's1' },
      { id: 'cam-2', siteId: 's1' },
    ]);
    permissionEvaluator.hasPermission
      .mockResolvedValueOnce(true)
      .mockResolvedValueOnce(false);

    prisma.detectionEvent.findMany.mockResolvedValue([
      { id: 'e1', cameraId: 'cam-1', eventType: 'fire_detected', severity: 'CRITICAL', camera: { name: 'Gate' } },
    ]);

    const res = await service.naturalSearch('org-1', 'user-1', { query: 'fire' });
    expect(prisma.detectionEvent.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          cameraId: { in: ['cam-1'] },
        }),
      }),
    );
    expect(res.matches).toHaveLength(1);
  });

  it('separates verifiedMetrics from aiSummary in generateReport', async () => {
    prisma.camera.findMany.mockResolvedValue([{ id: 'cam-1', siteId: 's1' }]);
    permissionEvaluator.hasPermission.mockResolvedValue(true);
    prisma.detectionEvent.findMany.mockResolvedValue([
      { id: 'e1', cameraId: 'cam-1', severity: 'CRITICAL', camera: { name: 'Gate' } },
    ]);

    const report = await service.generateReport('org-1', 'user-1', {
      reportType: ReportType.DAILY,
    });

    expect(report.verifiedMetrics.totalEvents).toBe(1);
    expect(report.verifiedMetrics.criticalIncidents).toBe(1);
    expect(report.aiSummary.isAiGenerated).toBe(true);
  });
});
