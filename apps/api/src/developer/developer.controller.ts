import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtUserPayload } from '@cameriq/shared-types';
import { PermissionAction } from '@prisma/client';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RequirePermission } from '../rbac/permissions.decorator';
import { PermissionsGuard } from '../rbac/permissions.guard';
import { CreateApiKeyDto, CreateWebhookDto } from './developer.dto';
import { DeveloperService } from './developer.service';

@ApiTags('Developer Platform')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller()
export class DeveloperController {
  constructor(private readonly developerService: DeveloperService) {}

  @Get('api-keys')
  @RequirePermission(PermissionAction.MANAGE_USERS)
  @ApiOperation({ summary: 'List active API keys (secrets never exposed)' })
  listKeys(@Req() req: { user: JwtUserPayload }) {
    return this.developerService.listApiKeys(req.user.organizationId);
  }

  @Post('api-keys')
  @RequirePermission(PermissionAction.MANAGE_USERS)
  @ApiOperation({ summary: 'Create a new scoped API key' })
  createKey(@Req() req: { user: JwtUserPayload }, @Body() dto: CreateApiKeyDto) {
    return this.developerService.createApiKey(req.user.organizationId, req.user.sub, dto);
  }

  @Delete('api-keys/:keyId')
  @RequirePermission(PermissionAction.MANAGE_USERS)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Revoke an API key' })
  async revokeKey(@Req() req: { user: JwtUserPayload }, @Param('keyId') keyId: string) {
    await this.developerService.revokeApiKey(req.user.organizationId, req.user.sub, keyId);
  }

  @Get('webhooks')
  @RequirePermission(PermissionAction.CONFIGURE_ALERTS)
  @ApiOperation({ summary: 'List configured webhooks' })
  listWebhooks(@Req() req: { user: JwtUserPayload }) {
    return this.developerService.listWebhooks(req.user.organizationId);
  }

  @Post('webhooks')
  @RequirePermission(PermissionAction.CONFIGURE_ALERTS)
  @ApiOperation({ summary: 'Register an HMAC-signed webhook endpoint' })
  createWebhook(@Req() req: { user: JwtUserPayload }, @Body() dto: CreateWebhookDto) {
    return this.developerService.createWebhook(req.user.organizationId, dto);
  }
}
