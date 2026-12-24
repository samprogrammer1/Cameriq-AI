import { Body, Controller, Get, Post, Query, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtUserPayload } from '@cameriq/shared-types';
import { PermissionAction } from '@prisma/client';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RequirePermission } from '../rbac/permissions.decorator';
import { PermissionsGuard } from '../rbac/permissions.guard';
import { CreateNotificationRuleDto } from './notifications.dto';
import { NotificationsService } from './notifications.service';

@ApiTags('Rules & Notifications')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller()
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @Get('rules')
  @RequirePermission(PermissionAction.CONFIGURE_ALERTS)
  @ApiOperation({ summary: 'List notification and custom alert rules' })
  listRules(@Req() req: { user: JwtUserPayload }) {
    return this.notificationsService.listRules(req.user.organizationId);
  }

  @Post('rules')
  @RequirePermission(PermissionAction.CONFIGURE_ALERTS)
  @ApiOperation({ summary: 'Create a custom alert / notification rule' })
  createRule(@Req() req: { user: JwtUserPayload }, @Body() dto: CreateNotificationRuleDto) {
    return this.notificationsService.createRule(req.user.organizationId, req.user.sub, dto);
  }

  @Get('notifications')
  @RequirePermission(PermissionAction.VIEW_EVENTS)
  @ApiOperation({ summary: 'List notification delivery logs' })
  listLogs(@Req() req: { user: JwtUserPayload }, @Query('limit') limit?: string) {
    return this.notificationsService.listLogs(req.user.organizationId, limit ? Number(limit) : 50);
  }
}
