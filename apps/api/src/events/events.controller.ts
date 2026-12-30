import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  StreamableFile,
  UseGuards,
} from '@nestjs/common';
import * as fs from 'fs';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtUserPayload } from '@cameriq/shared-types';
import { PermissionAction } from '@prisma/client';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RequirePermission } from '../rbac/permissions.decorator';
import { PermissionsGuard } from '../rbac/permissions.guard';
import { SuperAdminGuard } from '../super-admin/super-admin.guard';
import {
  AddIncidentCommentDto,
  IngestDetectionDto,
  QueryEventsDto,
  UpdateEventStatusDto,
  WorkerIngestDetectionDto,
} from './events.dto';
import { EventsGateway } from './events.gateway';
import { EventsService } from './events.service';

@ApiTags('Events')
@Controller('events')
export class EventsController {
  constructor(
    private readonly eventsService: EventsService,
    private readonly eventsGateway: EventsGateway,
  ) {}

  @Post('worker-ingest')
  @UseGuards(SuperAdminGuard)
  @ApiOperation({ summary: 'Internal AI Worker endpoint: ingest verified detection event' })
  workerIngest(@Body() dto: WorkerIngestDetectionDto) {
    return this.eventsService.ingestDetection(dto.organizationId, dto);
  }

  @Post('worker-live-boxes')
  @UseGuards(SuperAdminGuard)
  @ApiOperation({ summary: 'Internal AI Worker endpoint: broadcast live tracking boxes over WebSocket' })
  async workerLiveBoxes(
    @Body()
    body: {
      organizationId: string;
      cameraId: string;
      detections: Array<Record<string, unknown>>;
    },
  ) {
    await this.eventsGateway.emitEventToAuthorizedClients(
      'live.detections',
      body.organizationId,
      body.cameraId,
      {
        cameraId: body.cameraId,
        detections: body.detections ?? [],
      },
    );
    return { ok: true };
  }

  @Get('false-positives')
  @UseGuards(SuperAdminGuard)
  @ApiOperation({ summary: 'Export operator-marked false positives for hard-negative retraining' })
  listFalsePositives(@Query('limit') limit?: string) {
    return this.eventsService.listFalsePositivesForTraining(limit ? Number(limit) : 200);
  }

  @Post('ingest')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @ApiBearerAuth()
  @RequirePermission(PermissionAction.CONFIGURE_AI)
  @ApiOperation({ summary: 'Ingest a verified AI detection event and trigger rules/alerts' })
  ingest(@Req() req: { user: JwtUserPayload }, @Body() dto: IngestDetectionDto) {
    return this.eventsService.ingestDetection(req.user.organizationId, dto);
  }

  @Get()
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'List detection events filtered by camera-level VIEW_EVENTS permissions' })
  list(@Req() req: { user: JwtUserPayload }, @Query() query: QueryEventsDto) {
    return this.eventsService.listEvents(req.user.organizationId, req.user.sub, query);
  }

  @Get(':eventId')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get detailed detection event with snapshots, recordings, and notifications' })
  getOne(@Req() req: { user: JwtUserPayload }, @Param('eventId') eventId: string) {
    return this.eventsService.getEvent(req.user.organizationId, req.user.sub, eventId);
  }

  @Get(':eventId/snapshot')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Stream the captured JPEG snapshot image for a detection event' })
  async getSnapshot(@Req() req: { user: JwtUserPayload }, @Param('eventId') eventId: string) {
    const filePath = await this.eventsService.getEventSnapshotPath(
      req.user.organizationId,
      req.user.sub,
      eventId,
    );
    const stream = fs.createReadStream(filePath);
    return new StreamableFile(stream, {
      type: 'image/jpeg',
      disposition: 'inline',
    });
  }

  @Patch(':eventId/status')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Acknowledge, review, resolve, or mark an event as false positive' })
  updateStatus(
    @Req() req: { user: JwtUserPayload },
    @Param('eventId') eventId: string,
    @Body() dto: UpdateEventStatusDto,
  ) {
    return this.eventsService.updateStatus(req.user.organizationId, req.user.sub, eventId, dto);
  }

  @Get(':eventId/comments')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'List investigation comments and audit notes for an incident' })
  listComments(@Req() req: { user: JwtUserPayload }, @Param('eventId') eventId: string) {
    return this.eventsService.listIncidentComments(req.user.organizationId, req.user.sub, eventId);
  }

  @Post(':eventId/comments')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Add an investigation comment or note to an incident' })
  addComment(
    @Req() req: { user: JwtUserPayload },
    @Param('eventId') eventId: string,
    @Body() dto: AddIncidentCommentDto,
  ) {
    return this.eventsService.addIncidentComment(
      req.user.organizationId,
      req.user.sub,
      req.user.email,
      eventId,
      dto,
    );
  }
}
