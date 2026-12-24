import { Injectable, NotFoundException } from '@nestjs/common';
import { MovementDirection, PermissionAction } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { PermissionEvaluatorService } from '../rbac/permission-evaluator.service';
import {
  QueryVehicleMovementsDto,
  RecordVehicleMovementDto,
  UpsertVehicleRecordDto,
} from './vehicles.dto';

@Injectable()
export class VehiclesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly permissionEvaluator: PermissionEvaluatorService,
  ) {}

  private normalizePlate(plate: string): string {
    return plate.replace(/\s+/g, '').toUpperCase();
  }

  upsertVehicleRecord(organizationId: string, dto: UpsertVehicleRecordDto) {
    const plateNumber = this.normalizePlate(dto.plateNumber);
    return this.prisma.vehicleRecord.upsert({
      where: { organizationId_plateNumber: { organizationId, plateNumber } },
      update: {
        vehicleType: dto.vehicleType ?? 'car',
        authorizationStatus: dto.authorizationStatus,
        ownerName: dto.ownerName,
        notes: dto.notes,
      },
      create: {
        organizationId,
        plateNumber,
        vehicleType: dto.vehicleType ?? 'car',
        authorizationStatus: dto.authorizationStatus,
        ownerName: dto.ownerName,
        notes: dto.notes,
      },
    });
  }

  listVehicleRecords(organizationId: string) {
    return this.prisma.vehicleRecord.findMany({
      where: { organizationId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async recordMovement(organizationId: string, dto: RecordVehicleMovementDto) {
    const camera = await this.prisma.camera.findFirst({
      where: { id: dto.cameraId, organizationId, deletedAt: null },
      select: { id: true },
    });
    if (!camera) throw new NotFoundException('Camera not found in organization');

    const plateNumber = this.normalizePlate(dto.plateNumber);
    const occurredAt = dto.occurredAt ? new Date(dto.occurredAt) : new Date();
    const dedupeWindowStart = new Date(occurredAt.getTime() - 60_000);

    // Prevent duplicate vehicle records within 60-second cooldown window
    const duplicate = await this.prisma.vehicleMovement.findFirst({
      where: {
        organizationId,
        cameraId: dto.cameraId,
        occurredAt: { gte: dedupeWindowStart },
        OR: [
          ...(dto.trackerId ? [{ trackerId: dto.trackerId }] : []),
          { plateNumber, direction: dto.direction },
        ],
      },
      orderBy: { occurredAt: 'desc' },
    });
    if (duplicate) {
      return { deduplicated: true, movement: duplicate };
    }

    const vehicleRecord = await this.prisma.vehicleRecord.findUnique({
      where: { organizationId_plateNumber: { organizationId, plateNumber } },
    });

    let dwellSeconds: number | null = null;
    if (dto.direction === MovementDirection.EXIT) {
      const lastEntry = await this.prisma.vehicleMovement.findFirst({
        where: {
          organizationId,
          plateNumber,
          direction: MovementDirection.ENTRY,
          occurredAt: { lt: occurredAt },
        },
        orderBy: { occurredAt: 'desc' },
      });
      if (lastEntry) {
        dwellSeconds = Math.max(
          0,
          Math.round((occurredAt.getTime() - lastEntry.occurredAt.getTime()) / 1000),
        );
      }
    }

    const movement = await this.prisma.vehicleMovement.create({
      data: {
        organizationId,
        cameraId: dto.cameraId,
        vehicleRecordId: vehicleRecord?.id ?? null,
        plateNumber,
        ocrConfidence: dto.ocrConfidence,
        direction: dto.direction,
        trackerId: dto.trackerId,
        dwellSeconds,
        eventId: dto.eventId,
        occurredAt,
      },
      include: {
        vehicleRecord: true,
        camera: { select: { id: true, name: true } },
      },
    });

    return { deduplicated: false, movement };
  }

  async listMovements(organizationId: string, userId: string, query: QueryVehicleMovementsDto) {
    const movements = await this.prisma.vehicleMovement.findMany({
      where: {
        organizationId,
        ...(query.plateNumber ? { plateNumber: this.normalizePlate(query.plateNumber) } : {}),
        ...(query.cameraId ? { cameraId: query.cameraId } : {}),
        ...(query.direction ? { direction: query.direction } : {}),
      },
      include: {
        camera: { select: { id: true, name: true, siteId: true } },
        vehicleRecord: { select: { authorizationStatus: true, ownerName: true, vehicleType: true } },
      },
      orderBy: { occurredAt: 'desc' },
      take: 100,
    });

    const permCache = new Map<string, boolean>();
    const authorized = [];
    for (const mov of movements) {
      let allowed = permCache.get(mov.cameraId);
      if (allowed === undefined) {
        allowed = await this.permissionEvaluator.hasPermission({
          userId,
          organizationId,
          cameraId: mov.cameraId,
          siteId: mov.camera.siteId,
          action: PermissionAction.VIEW_EVENTS,
        });
        permCache.set(mov.cameraId, allowed);
      }
      if (allowed) authorized.push(mov);
    }

    return authorized;
  }

  async getAnalytics(organizationId: string) {
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);

    const [entriesToday, exitsToday, avgDwell] = await Promise.all([
      this.prisma.vehicleMovement.count({
        where: { organizationId, direction: MovementDirection.ENTRY, occurredAt: { gte: startOfDay } },
      }),
      this.prisma.vehicleMovement.count({
        where: { organizationId, direction: MovementDirection.EXIT, occurredAt: { gte: startOfDay } },
      }),
      this.prisma.vehicleMovement.aggregate({
        where: { organizationId, dwellSeconds: { not: null }, occurredAt: { gte: startOfDay } },
        _avg: { dwellSeconds: true },
      }),
    ]);

    return {
      entriesToday,
      exitsToday,
      estimatedOccupancy: Math.max(0, entriesToday - exitsToday),
      averageDwellSeconds: Math.round(avgDwell._avg.dwellSeconds ?? 0),
    };
  }
}
