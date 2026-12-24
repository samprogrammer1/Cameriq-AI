import { AiProcessingStatus } from '@prisma/client';
import { CredentialCryptoService } from '../cameras/credential-crypto.service';
import { PrismaService } from '../prisma/prisma.service';
import { AiModelsService } from './ai-models.service';

describe('AiModelsService', () => {
  let service: AiModelsService;
  let prisma: {
    camera: { findFirst: jest.Mock; update: jest.Mock };
    aiModel: { findFirst: jest.Mock; findMany: jest.Mock };
    cameraAiConfig: { upsert: jest.Mock; count: jest.Mock; findMany: jest.Mock; findUnique: jest.Mock };
    organizationModelEntitlement: { count: jest.Mock; findUnique: jest.Mock };
    subscription: { findFirst: jest.Mock };
    auditLog: { create: jest.Mock };
  };

  beforeEach(() => {
    prisma = {
      camera: { findFirst: jest.fn(), update: jest.fn() },
      aiModel: { findFirst: jest.fn(), findMany: jest.fn() },
      cameraAiConfig: { upsert: jest.fn(), count: jest.fn(), findMany: jest.fn(), findUnique: jest.fn() },
      organizationModelEntitlement: { count: jest.fn().mockResolvedValue(0), findUnique: jest.fn() },
      subscription: { findFirst: jest.fn().mockResolvedValue(null) },
      auditLog: { create: jest.fn() },
    };
    service = new AiModelsService(
      prisma as unknown as PrismaService,
      { decrypt: jest.fn() } as unknown as CredentialCryptoService,
    );
  });

  it('activates camera AI status when at least one model is enabled', async () => {
    prisma.camera.findFirst.mockResolvedValue({ id: 'cam-1', organizationId: 'org-1' });
    prisma.aiModel.findFirst.mockResolvedValue({ id: 'mod-1', slug: 'fire-detector-v1' });
    prisma.cameraAiConfig.upsert.mockResolvedValue({ id: 'cfg-1', enabled: true });
    prisma.cameraAiConfig.count.mockResolvedValue(1);

    await service.upsertCameraAiConfig('org-1', 'user-1', 'cam-1', 'mod-1', {
      enabled: true,
      confidenceThreshold: 0.5,
      processingFps: 4,
      detectionZones: [{ name: 'Loading Bay', points: [{ x: 0.1, y: 0.1 }, { x: 0.9, y: 0.1 }, { x: 0.9, y: 0.9 }] }],
    });

    expect(prisma.camera.update).toHaveBeenCalledWith({
      where: { id: 'cam-1' },
      data: { aiStatus: AiProcessingStatus.ACTIVE },
    });
  });

  it('disables camera AI status when all models are disabled', async () => {
    prisma.camera.findFirst.mockResolvedValue({ id: 'cam-1', organizationId: 'org-1' });
    prisma.aiModel.findFirst.mockResolvedValue({ id: 'mod-1', slug: 'fire-detector-v1' });
    prisma.cameraAiConfig.upsert.mockResolvedValue({ id: 'cfg-1', enabled: false });
    prisma.cameraAiConfig.count.mockResolvedValue(0);

    await service.upsertCameraAiConfig('org-1', 'user-1', 'cam-1', 'mod-1', {
      enabled: false,
      confidenceThreshold: 0.5,
      processingFps: 2,
    });

    expect(prisma.camera.update).toHaveBeenCalledWith({
      where: { id: 'cam-1' },
      data: { aiStatus: AiProcessingStatus.DISABLED },
    });
  });
});
