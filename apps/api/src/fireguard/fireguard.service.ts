import { Injectable, NotFoundException } from '@nestjs/common';
import { ExtinguisherStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateExtinguisherStationDto,
  CreateMonitoringZoneDto,
  UpdateExtinguisherStationDto,
  UpdateExtinguisherStatusDto,
  UpdateMonitoringZoneDto,
} from './fireguard.dto';

@Injectable()
export class FireguardService {
  constructor(private readonly prisma: PrismaService) {}

  // ---- YellowGuard AI ----

  listYellowZones(organizationId: string, cameraId?: string) {
    return this.prisma.monitoringZone.findMany({
      where: { organizationId, ...(cameraId ? { cameraId } : {}) },
      include: { camera: { select: { id: true, name: true, streamStatus: true } } },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createYellowZone(organizationId: string, dto: CreateMonitoringZoneDto) {
    const cam = await this.prisma.camera.findFirst({
      where: { id: dto.cameraId, organizationId, deletedAt: null },
      select: { id: true },
    });
    if (!cam) throw new NotFoundException('Camera not found in organization');

    return this.prisma.monitoringZone.create({
      data: {
        organizationId,
        cameraId: dto.cameraId,
        name: dto.name,
        zoneType: dto.zoneType,
        polygonJson: dto.polygon as unknown as Prisma.InputJsonValue,
        targetClasses: dto.targetClasses ?? ['box', 'pallet', 'trolley', 'forklift', 'car', 'truck'],
        minOverlapPct: dto.minOverlapPct ?? 30,
        maxDurationSec: dto.maxDurationSec ?? 300,
        occlusionGraceSec: dto.occlusionGraceSec ?? 20,
      },
      include: { camera: { select: { id: true, name: true } } },
    });
  }

  async updateYellowZone(organizationId: string, zoneId: string, dto: UpdateMonitoringZoneDto) {
    const zone = await this.prisma.monitoringZone.findFirst({
      where: { id: zoneId, organizationId },
    });
    if (!zone) throw new NotFoundException('Monitoring zone not found');

    return this.prisma.monitoringZone.update({
      where: { id: zoneId },
      data: {
        ...(dto.name !== undefined ? { name: dto.name } : {}),
        ...(dto.zoneType !== undefined ? { zoneType: dto.zoneType } : {}),
        ...(dto.minOverlapPct !== undefined ? { minOverlapPct: dto.minOverlapPct } : {}),
        ...(dto.maxDurationSec !== undefined ? { maxDurationSec: dto.maxDurationSec } : {}),
        ...(dto.occlusionGraceSec !== undefined ? { occlusionGraceSec: dto.occlusionGraceSec } : {}),
        ...(dto.polygon !== undefined
          ? { polygonJson: dto.polygon as unknown as Prisma.InputJsonValue }
          : {}),
      },
      include: { camera: { select: { id: true, name: true } } },
    });
  }

  async deleteYellowZone(organizationId: string, zoneId: string) {
    const zone = await this.prisma.monitoringZone.findFirst({
      where: { id: zoneId, organizationId },
    });
    if (!zone) throw new NotFoundException('Monitoring zone not found');
    await this.prisma.monitoringZone.delete({ where: { id: zoneId } });
  }

  // ---- ExtinguisherGuard AI ----

  async getExtinguisherDashboard(organizationId: string) {
    const stations = await this.prisma.extinguisherStation.findMany({
      where: { organizationId },
      include: {
        camera: { select: { id: true, name: true, streamStatus: true } },
        site: { select: { id: true, name: true } },
      },
      orderBy: { stationCode: 'asc' },
    });

    const summary = {
      registered: stations.length,
      visible: stations.filter((s) => s.currentStatus === ExtinguisherStatus.PRESENT_VISIBLE).length,
      visibilityBlocked: stations.filter(
        (s) =>
          s.currentStatus === ExtinguisherStatus.PARTIALLY_OBSCURED ||
          s.currentStatus === ExtinguisherStatus.COMPLETELY_OBSCURED,
      ).length,
      missing: stations.filter((s) => s.currentStatus === ExtinguisherStatus.MISSING).length,
      camerasUnavailable: stations.filter(
        (s) => s.currentStatus === ExtinguisherStatus.CAMERA_UNAVAILABLE,
      ).length,
      visualLimitationNote:
        'CCTV verifies visual presence, visibility, and front clearance only—not internal pressure, charge, or safety seal integrity.',
    };

    return { summary, stations };
  }

  async createExtinguisherStation(organizationId: string, dto: CreateExtinguisherStationDto) {
    const [site, cam] = await Promise.all([
      this.prisma.site.findFirst({ where: { id: dto.siteId, organizationId, deletedAt: null } }),
      this.prisma.camera.findFirst({ where: { id: dto.cameraId, organizationId, deletedAt: null } }),
    ]);
    if (!site) throw new NotFoundException('Site not found');
    if (!cam) throw new NotFoundException('Camera not found');

    return this.prisma.extinguisherStation.create({
      data: {
        organizationId,
        siteId: dto.siteId,
        cameraId: dto.cameraId,
        stationCode: dto.stationCode.trim().toUpperCase(),
        locationLabel: dto.locationLabel,
        stationBboxJson: dto.stationBbox as Prisma.InputJsonValue,
        accessZoneJson: (dto.accessZone ?? []) as unknown as Prisma.InputJsonValue,
        missingThresholdSec: dto.missingThresholdSec ?? 120,
        visibilityThresholdSec: dto.visibilityThresholdSec ?? 300,
        accessThresholdSec: dto.accessThresholdSec ?? 180,
        sensitivity: dto.sensitivity ?? 'BALANCED',
      },
      include: {
        camera: { select: { id: true, name: true } },
        site: { select: { id: true, name: true } },
      },
    });
  }

  async updateExtinguisherStatus(
    organizationId: string,
    stationId: string,
    dto: UpdateExtinguisherStatusDto,
  ) {
    const station = await this.prisma.extinguisherStation.findFirst({
      where: { id: stationId, organizationId },
    });
    if (!station) throw new NotFoundException('Extinguisher station not found');

    // Camera Health Gate: never report MISSING when camera is offline
    const effectiveStatus =
      dto.cameraOnline === false ? ExtinguisherStatus.CAMERA_UNAVAILABLE : dto.status;

    return this.prisma.extinguisherStation.update({
      where: { id: stationId },
      data: {
        currentStatus: effectiveStatus,
        ...(effectiveStatus === ExtinguisherStatus.PRESENT_VISIBLE ? { lastSeenAt: new Date() } : {}),
      },
    });
  }

  async updateExtinguisherStation(
    organizationId: string,
    stationId: string,
    dto: UpdateExtinguisherStationDto,
  ) {
    const station = await this.prisma.extinguisherStation.findFirst({
      where: { id: stationId, organizationId },
    });
    if (!station) throw new NotFoundException('Extinguisher station not found');

    return this.prisma.extinguisherStation.update({
      where: { id: stationId },
      data: {
        ...(dto.siteId !== undefined ? { siteId: dto.siteId } : {}),
        ...(dto.cameraId !== undefined ? { cameraId: dto.cameraId } : {}),
        ...(dto.stationCode !== undefined ? { stationCode: dto.stationCode.trim().toUpperCase() } : {}),
        ...(dto.locationLabel !== undefined ? { locationLabel: dto.locationLabel } : {}),
        ...(dto.missingThresholdSec !== undefined ? { missingThresholdSec: dto.missingThresholdSec } : {}),
        ...(dto.stationBbox !== undefined
          ? { stationBboxJson: dto.stationBbox as Prisma.InputJsonValue }
          : {}),
      },
      include: {
        camera: { select: { id: true, name: true } },
        site: { select: { id: true, name: true } },
      },
    });
  }

  async deleteExtinguisherStation(organizationId: string, stationId: string) {
    const station = await this.prisma.extinguisherStation.findFirst({
      where: { id: stationId, organizationId },
    });
    if (!station) throw new NotFoundException('Extinguisher station not found');
    await this.prisma.extinguisherStation.delete({ where: { id: stationId } });
  }
}
