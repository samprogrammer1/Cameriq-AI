import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtUserPayload } from '@cameriq/shared-types';
import { PermissionAction } from '@prisma/client';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RequirePermission } from '../rbac/permissions.decorator';
import { PermissionsGuard } from '../rbac/permissions.guard';
import {
  CreateExtinguisherStationDto,
  CreateMonitoringZoneDto,
  UpdateExtinguisherStationDto,
  UpdateExtinguisherStatusDto,
  UpdateMonitoringZoneDto,
} from './fireguard.dto';
import { FireguardService } from './fireguard.service';

@ApiTags('FireGuard AI (YellowGuard & ExtinguisherGuard)')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('fireguard')
export class FireguardController {
  constructor(private readonly fireguardService: FireguardService) {}

  @Get('yellow-zones')
  @RequirePermission(PermissionAction.VIEW_EVENTS)
  @ApiOperation({ summary: 'List YellowGuard AI monitoring zones' })
  listZones(@Req() req: { user: JwtUserPayload }, @Query('cameraId') cameraId?: string) {
    return this.fireguardService.listYellowZones(req.user.organizationId, cameraId);
  }

  @Post('yellow-zones')
  @RequirePermission(PermissionAction.CONFIGURE_AI)
  @ApiOperation({ summary: 'Create a YellowGuard AI floor marking / pathway / exit zone' })
  createZone(@Req() req: { user: JwtUserPayload }, @Body() dto: CreateMonitoringZoneDto) {
    return this.fireguardService.createYellowZone(req.user.organizationId, dto);
  }

  @Patch('yellow-zones/:zoneId')
  @RequirePermission(PermissionAction.CONFIGURE_AI)
  @ApiOperation({ summary: 'Update a YellowGuard AI monitoring zone' })
  updateZone(
    @Req() req: { user: JwtUserPayload },
    @Param('zoneId') zoneId: string,
    @Body() dto: UpdateMonitoringZoneDto,
  ) {
    return this.fireguardService.updateYellowZone(req.user.organizationId, zoneId, dto);
  }

  @Delete('yellow-zones/:zoneId')
  @RequirePermission(PermissionAction.CONFIGURE_AI)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete a YellowGuard AI monitoring zone' })
  async deleteZone(@Req() req: { user: JwtUserPayload }, @Param('zoneId') zoneId: string) {
    await this.fireguardService.deleteYellowZone(req.user.organizationId, zoneId);
  }

  @Get('extinguishers')
  @RequirePermission(PermissionAction.VIEW_EVENTS)
  @ApiOperation({ summary: 'Get ExtinguisherGuard AI digital inventory & status summary' })
  listExtinguishers(@Req() req: { user: JwtUserPayload }) {
    return this.fireguardService.getExtinguisherDashboard(req.user.organizationId);
  }

  @Post('extinguishers')
  @RequirePermission(PermissionAction.CONFIGURE_AI)
  @ApiOperation({ summary: 'Register a designated fire extinguisher station' })
  createExtinguisher(
    @Req() req: { user: JwtUserPayload },
    @Body() dto: CreateExtinguisherStationDto,
  ) {
    return this.fireguardService.createExtinguisherStation(req.user.organizationId, dto);
  }

  @Patch('extinguishers/:stationId')
  @RequirePermission(PermissionAction.CONFIGURE_AI)
  @ApiOperation({ summary: 'Update a registered extinguisher / monitored object station' })
  updateExtinguisher(
    @Req() req: { user: JwtUserPayload },
    @Param('stationId') stationId: string,
    @Body() dto: UpdateExtinguisherStationDto,
  ) {
    return this.fireguardService.updateExtinguisherStation(req.user.organizationId, stationId, dto);
  }

  @Delete('extinguishers/:stationId')
  @RequirePermission(PermissionAction.CONFIGURE_AI)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete a registered extinguisher / monitored object station' })
  async deleteExtinguisher(@Req() req: { user: JwtUserPayload }, @Param('stationId') stationId: string) {
    await this.fireguardService.deleteExtinguisherStation(req.user.organizationId, stationId);
  }

  @Patch('extinguishers/:stationId/status')
  @RequirePermission(PermissionAction.CONFIGURE_AI)
  @ApiOperation({ summary: 'Update extinguisher station visual availability status' })
  updateExtinguisherStatus(
    @Req() req: { user: JwtUserPayload },
    @Param('stationId') stationId: string,
    @Body() dto: UpdateExtinguisherStatusDto,
  ) {
    return this.fireguardService.updateExtinguisherStatus(req.user.organizationId, stationId, dto);
  }
}
