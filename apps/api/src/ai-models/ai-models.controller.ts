import { Body, Controller, Get, Param, Post, Put, Query, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtUserPayload } from '@cameriq/shared-types';
import { PermissionAction } from '@prisma/client';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RequirePermission } from '../rbac/permissions.decorator';
import { PermissionsGuard } from '../rbac/permissions.guard';
import { SuperAdminGuard } from '../super-admin/super-admin.guard';
import { UpsertCameraAiConfigDto } from './ai-models.dto';
import { AiModelsService } from './ai-models.service';

@ApiTags('AI Models & Camera AI Config')
@Controller()
export class AiModelsController {
  constructor(private readonly aiModelsService: AiModelsService) {}

  @Get('ai-models/active-streams')
  @UseGuards(SuperAdminGuard)
  @ApiOperation({ summary: 'Internal AI Worker endpoint: list cameras with active AI configs' })
  getActiveStreamsForWorker(@Query('organizationId') organizationId?: string) {
    return this.aiModelsService.getActiveStreamsForWorker(organizationId);
  }

  @Post('ai-models/worker-heartbeat')
  @UseGuards(SuperAdminGuard)
  @ApiOperation({ summary: 'Internal AI Worker endpoint: sync camera ONLINE/OFFLINE heartbeat' })
  syncWorkerHeartbeat(@Body() body: { statuses?: Array<{ cameraId: string; online: boolean }> }) {
    return this.aiModelsService.syncWorkerHeartbeats(body?.statuses ?? []);
  }

  @Get('ai-models')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'List available Computer Vision models and organization entitlement status' })
  listModels(@Req() req: { user: JwtUserPayload }) {
    return this.aiModelsService.listModels(req.user.organizationId);
  }

  @Get('cameras/:cameraId/ai-config')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @ApiBearerAuth()
  @RequirePermission(PermissionAction.VIEW_LIVE)
  @ApiOperation({ summary: 'Get per-camera AI model toggles, thresholds, and polygon zones' })
  getCameraAiConfig(@Req() req: { user: JwtUserPayload }, @Param('cameraId') cameraId: string) {
    return this.aiModelsService.getCameraAiConfig(req.user.organizationId, cameraId);
  }

  @Put('cameras/:cameraId/ai-config/:modelId')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @ApiBearerAuth()
  @RequirePermission(PermissionAction.CONFIGURE_AI)
  @ApiOperation({ summary: 'Enable/disable an AI model for a camera and configure zones' })
  upsertCameraAiConfig(
    @Req() req: { user: JwtUserPayload },
    @Param('cameraId') cameraId: string,
    @Param('modelId') modelId: string,
    @Body() dto: UpsertCameraAiConfigDto,
  ) {
    return this.aiModelsService.upsertCameraAiConfig(
      req.user.organizationId,
      req.user.sub,
      cameraId,
      modelId,
      dto,
    );
  }
}
