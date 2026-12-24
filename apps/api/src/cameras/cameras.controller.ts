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
  Put,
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
  AssignCameraPermissionDto,
  BulkCreateCamerasDto,
  BulkNvrImportDto,
  CreateCameraDto,
  UpdateCameraDto,
} from './cameras.dto';
import { CamerasService } from './cameras.service';

@ApiTags('Cameras')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('cameras')
export class CamerasController {
  constructor(private readonly camerasService: CamerasService) {}

  @Post()
  @RequirePermission(PermissionAction.CONFIGURE_CAMERA)
  @ApiOperation({ summary: 'Register a new camera with encrypted credentials and SSRF validation' })
  create(@Req() req: { user: JwtUserPayload }, @Body() dto: CreateCameraDto) {
    return this.camerasService.createCamera(req.user.organizationId, req.user.sub, dto);
  }

  @Post('bulk')
  @RequirePermission(PermissionAction.CONFIGURE_CAMERA)
  @ApiOperation({ summary: 'Bulk register multiple IP/RTSP cameras at once' })
  bulkCreate(@Req() req: { user: JwtUserPayload }, @Body() dto: BulkCreateCamerasDto) {
    return this.camerasService.bulkCreateCameras(req.user.organizationId, req.user.sub, dto);
  }

  @Post('bulk/nvr')
  @RequirePermission(PermissionAction.CONFIGURE_CAMERA)
  @ApiOperation({ summary: 'Auto-generate and register all channels (1..N) from an NVR/DVR' })
  bulkImportNvr(@Req() req: { user: JwtUserPayload }, @Body() dto: BulkNvrImportDto) {
    return this.camerasService.bulkImportNvrChannels(req.user.organizationId, req.user.sub, dto);
  }

  @Post('discover/onvif')
  @RequirePermission(PermissionAction.CONFIGURE_CAMERA)
  @ApiOperation({ summary: 'Discover ONVIF cameras on local subnet (self-hosted/edge only)' })
  discoverOnvif() {
    return this.camerasService.discoverOnvif();
  }

  @Get()
  @ApiOperation({ summary: 'List authorized cameras in the organization (credentials masked)' })
  list(@Req() req: { user: JwtUserPayload }) {
    return this.camerasService.listCameras(req.user.organizationId, req.user.sub);
  }

  @Get(':cameraId')
  @RequirePermission(PermissionAction.VIEW_LIVE)
  @ApiOperation({ summary: 'Get camera details (credentials masked)' })
  getOne(@Req() req: { user: JwtUserPayload }, @Param('cameraId') cameraId: string) {
    return this.camerasService.getCamera(req.user.organizationId, cameraId);
  }

  @Patch(':cameraId')
  @RequirePermission(PermissionAction.CONFIGURE_CAMERA)
  @ApiOperation({ summary: 'Update camera metadata' })
  update(
    @Req() req: { user: JwtUserPayload },
    @Param('cameraId') cameraId: string,
    @Body() dto: UpdateCameraDto,
  ) {
    return this.camerasService.updateCamera(req.user.organizationId, cameraId, dto);
  }

  @Delete(':cameraId')
  @RequirePermission(PermissionAction.CONFIGURE_CAMERA)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Soft-delete a camera' })
  async remove(@Req() req: { user: JwtUserPayload }, @Param('cameraId') cameraId: string) {
    await this.camerasService.deleteCamera(req.user.organizationId, req.user.sub, cameraId);
  }

  @Post(':cameraId/test-connection')
  @RequirePermission(PermissionAction.CONFIGURE_CAMERA)
  @ApiOperation({ summary: 'Test RTSP/ONVIF TCP reachability and update stream status' })
  testConnection(@Req() req: { user: JwtUserPayload }, @Param('cameraId') cameraId: string) {
    return this.camerasService.testConnection(req.user.organizationId, cameraId);
  }

  @Post(':cameraId/stream-token')
  @RequirePermission(PermissionAction.VIEW_LIVE)
  @ApiOperation({ summary: 'Issue short-lived signed HLS/WebRTC playback token' })
  issueStreamToken(@Req() req: { user: JwtUserPayload }, @Param('cameraId') cameraId: string) {
    return this.camerasService.issueStreamToken(req.user.organizationId, req.user.sub, cameraId);
  }

  @Put(':cameraId/permissions')
  @RequirePermission(PermissionAction.SHARE_CAMERA)
  @ApiOperation({ summary: 'Assign per-camera, temporary, or emergency user permissions' })
  assignPermission(
    @Req() req: { user: JwtUserPayload },
    @Param('cameraId') cameraId: string,
    @Body() dto: AssignCameraPermissionDto,
  ) {
    return this.camerasService.assignPermission(req.user.organizationId, req.user.sub, cameraId, dto);
  }
}
