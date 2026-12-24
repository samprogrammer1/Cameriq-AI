import { MovementDirection } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { PermissionEvaluatorService } from '../rbac/permission-evaluator.service';
import { VehiclesService } from './vehicles.service';

describe('VehiclesService', () => {
  let service: VehiclesService;
  let prisma: {
    camera: { findFirst: jest.Mock };
    vehicleRecord: { findUnique: jest.Mock; upsert: jest.Mock };
    vehicleMovement: { findFirst: jest.Mock; create: jest.Mock };
  };

  beforeEach(() => {
    prisma = {
      camera: { findFirst: jest.fn() },
      vehicleRecord: { findUnique: jest.fn(), upsert: jest.fn() },
      vehicleMovement: { findFirst: jest.fn(), create: jest.fn() },
    };
    service = new VehiclesService(
      prisma as unknown as PrismaService,
      { hasPermission: jest.fn() } as unknown as PermissionEvaluatorService,
    );
  });

  it('deduplicates repeated detections within 60 seconds', async () => {
    prisma.camera.findFirst.mockResolvedValue({ id: 'cam-1' });
    prisma.vehicleMovement.findFirst.mockResolvedValue({ id: 'mov-existing', plateNumber: 'MH12AB1234' });

    const res = await service.recordMovement('org-1', {
      cameraId: 'cam-1',
      plateNumber: 'mh12 ab 1234',
      ocrConfidence: 0.9,
      direction: MovementDirection.ENTRY,
      trackerId: 'trk-1',
    });

    expect(res.deduplicated).toBe(true);
    expect(prisma.vehicleMovement.create).not.toHaveBeenCalled();
  });

  it('calculates dwellSeconds on EXIT from last ENTRY', async () => {
    prisma.camera.findFirst.mockResolvedValue({ id: 'cam-1' });
    prisma.vehicleMovement.findFirst
      .mockResolvedValueOnce(null) // no duplicate
      .mockResolvedValueOnce({
        id: 'mov-entry',
        occurredAt: new Date('2026-12-22T10:00:00.000Z'),
      });
    prisma.vehicleRecord.findUnique.mockResolvedValue({ id: 'veh-1' });
    prisma.vehicleMovement.create.mockImplementation(({ data }) => Promise.resolve(data));

    const res = await service.recordMovement('org-1', {
      cameraId: 'cam-1',
      plateNumber: 'MH12AB1234',
      ocrConfidence: 0.95,
      direction: MovementDirection.EXIT,
      occurredAt: '2026-12-22T10:30:00.000Z',
    });

    expect(res.deduplicated).toBe(false);
    expect(res.movement.dwellSeconds).toBe(1800);
  });
});
