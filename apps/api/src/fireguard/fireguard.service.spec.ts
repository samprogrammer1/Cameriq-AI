import { ExtinguisherStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { FireguardService } from './fireguard.service';

describe('FireguardService', () => {
  let service: FireguardService;
  let prisma: {
    extinguisherStation: { findMany: jest.Mock; findFirst: jest.Mock; update: jest.Mock };
  };

  beforeEach(() => {
    prisma = {
      extinguisherStation: {
        findMany: jest.fn(),
        findFirst: jest.fn(),
        update: jest.fn(),
      },
    };
    service = new FireguardService(prisma as unknown as PrismaService);
  });

  it('computes accurate ExtinguisherGuard inventory summary counts', async () => {
    prisma.extinguisherStation.findMany.mockResolvedValue([
      { currentStatus: ExtinguisherStatus.PRESENT_VISIBLE },
      { currentStatus: ExtinguisherStatus.PARTIALLY_OBSCURED },
      { currentStatus: ExtinguisherStatus.MISSING },
      { currentStatus: ExtinguisherStatus.CAMERA_UNAVAILABLE },
    ]);

    const res = await service.getExtinguisherDashboard('org-1');
    expect(res.summary.registered).toBe(4);
    expect(res.summary.visible).toBe(1);
    expect(res.summary.visibilityBlocked).toBe(1);
    expect(res.summary.missing).toBe(1);
    expect(res.summary.camerasUnavailable).toBe(1);
  });

  it('enforces CAMERA_UNAVAILABLE when cameraOnline is false instead of MISSING', async () => {
    prisma.extinguisherStation.findFirst.mockResolvedValue({ id: 'fe-1' });
    prisma.extinguisherStation.update.mockImplementation(({ data }) => Promise.resolve(data));

    const updated = await service.updateExtinguisherStatus('org-1', 'fe-1', {
      status: ExtinguisherStatus.MISSING,
      cameraOnline: false,
    });

    expect(updated.currentStatus).toBe(ExtinguisherStatus.CAMERA_UNAVAILABLE);
  });
});
