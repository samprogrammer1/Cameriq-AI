import { EventStatus } from '@prisma/client';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../prisma/prisma.service';
import { PermissionEvaluatorService } from '../rbac/permission-evaluator.service';
import { EventsGateway } from './events.gateway';
import { EventsService } from './events.service';

describe('EventsService', () => {
  let service: EventsService;
  let prisma: {
    detectionEvent: { findMany: jest.Mock; findFirst: jest.Mock; update: jest.Mock };
    auditLog: { create: jest.Mock };
  };
  let permissionEvaluator: { hasPermission: jest.Mock };
  let notificationsService: { dispatchForEvent: jest.Mock };
  let eventsGateway: { emitEventToAuthorizedClients: jest.Mock };

  beforeEach(() => {
    prisma = {
      detectionEvent: { findMany: jest.fn(), findFirst: jest.fn(), update: jest.fn() },
      auditLog: { create: jest.fn() },
    };
    permissionEvaluator = { hasPermission: jest.fn() };
    notificationsService = { dispatchForEvent: jest.fn() };
    eventsGateway = { emitEventToAuthorizedClients: jest.fn() };

    service = new EventsService(
      prisma as unknown as PrismaService,
      permissionEvaluator as unknown as PermissionEvaluatorService,
      notificationsService as unknown as NotificationsService,
      eventsGateway as unknown as EventsGateway,
    );
  });

  it('filters listEvents strictly by per-camera VIEW_EVENTS permissions', async () => {
    prisma.detectionEvent.findMany.mockResolvedValue([
      { id: 'e1', cameraId: 'cam-allowed', siteId: 's1' },
      { id: 'e2', cameraId: 'cam-denied', siteId: 's1' },
    ]);
    permissionEvaluator.hasPermission
      .mockResolvedValueOnce(true)
      .mockResolvedValueOnce(false);

    const results = await service.listEvents('org-1', 'user-1', {});
    expect(results).toHaveLength(1);
    expect(results[0].id).toBe('e1');
  });

  it('updates event status, writes audit log, and emits Socket.IO update', async () => {
    prisma.detectionEvent.findFirst.mockResolvedValue({
      id: 'e1',
      cameraId: 'cam-1',
      siteId: 's1',
      status: EventStatus.NEW,
      acknowledgedAt: null,
    });
    permissionEvaluator.hasPermission.mockResolvedValue(true);
    prisma.detectionEvent.update.mockResolvedValue({
      id: 'e1',
      cameraId: 'cam-1',
      status: EventStatus.ACKNOWLEDGED,
    });

    const updated = await service.updateStatus('org-1', 'user-1', 'e1', {
      status: EventStatus.ACKNOWLEDGED,
    });

    expect(updated.status).toBe(EventStatus.ACKNOWLEDGED);
    expect(prisma.auditLog.create).toHaveBeenCalledTimes(1);
    expect(eventsGateway.emitEventToAuthorizedClients).toHaveBeenCalledWith(
      'event.updated',
      'org-1',
      'cam-1',
      expect.any(Object),
    );
  });
});
