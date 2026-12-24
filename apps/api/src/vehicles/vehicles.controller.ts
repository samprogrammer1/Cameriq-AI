import { Body, Controller, Get, Post, Put, Query, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtUserPayload } from '@cameriq/shared-types';
import { PermissionAction } from '@prisma/client';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RequirePermission } from '../rbac/permissions.decorator';
import { PermissionsGuard } from '../rbac/permissions.guard';
import {
  QueryVehicleMovementsDto,
  RecordVehicleMovementDto,
  UpsertVehicleRecordDto,
} from './vehicles.dto';
import { VehiclesService } from './vehicles.service';

@ApiTags('Vehicle Intelligence')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('vehicles')
export class VehiclesController {
  constructor(private readonly vehiclesService: VehiclesService) {}

  @Get()
  @RequirePermission(PermissionAction.VIEW_EVENTS)
  @ApiOperation({ summary: 'List authorized, visitor, and blocked vehicle records' })
  listRecords(@Req() req: { user: JwtUserPayload }) {
    return this.vehiclesService.listVehicleRecords(req.user.organizationId);
  }

  @Put()
  @RequirePermission(PermissionAction.CONFIGURE_AI)
  @ApiOperation({ summary: 'Register or update an authorized/blocked vehicle plate' })
  upsertRecord(@Req() req: { user: JwtUserPayload }, @Body() dto: UpsertVehicleRecordDto) {
    return this.vehiclesService.upsertVehicleRecord(req.user.organizationId, dto);
  }

  @Post('movements')
  @RequirePermission(PermissionAction.CONFIGURE_AI)
  @ApiOperation({ summary: 'Record deduplicated vehicle entry/exit movement with dwell calculation' })
  recordMovement(@Req() req: { user: JwtUserPayload }, @Body() dto: RecordVehicleMovementDto) {
    return this.vehiclesService.recordMovement(req.user.organizationId, dto);
  }

  @Get('movements')
  @ApiOperation({ summary: 'List vehicle entry/exit movements filtered by camera permissions' })
  listMovements(@Req() req: { user: JwtUserPayload }, @Query() query: QueryVehicleMovementsDto) {
    return this.vehiclesService.listMovements(req.user.organizationId, req.user.sub, query);
  }

  @Get('analytics')
  @RequirePermission(PermissionAction.VIEW_ANALYTICS)
  @ApiOperation({ summary: 'Get today vehicle entry/exit counts, occupancy, and average dwell time' })
  analytics(@Req() req: { user: JwtUserPayload }) {
    return this.vehiclesService.getAnalytics(req.user.organizationId);
  }
}
