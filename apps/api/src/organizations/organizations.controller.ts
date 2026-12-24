import { Body, Controller, Get, Param, Patch, Post, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtUserPayload } from '@cameriq/shared-types';
import { PermissionAction } from '@prisma/client';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RequirePermission } from '../rbac/permissions.decorator';
import { PermissionsGuard } from '../rbac/permissions.guard';
import { CreateRoleDto, CreateSiteDto, CreateUserDto, UpdateRoleDto, UpdateUserDto } from './organizations.dto';
import { OrganizationsService } from './organizations.service';

@ApiTags('Organizations & RBAC')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('org')
export class OrganizationsController {
  constructor(private readonly orgService: OrganizationsService) {}

  @Get('overview')
  @ApiOperation({ summary: 'Get real-time organization dashboard overview metrics' })
  overview(@Req() req: { user: JwtUserPayload }) {
    return this.orgService.getOverviewStats(req.user.organizationId);
  }

  @Get('entitlements')
  @ApiOperation({ summary: 'Get organization subscription limits, allowed pages, and user effective permissions' })
  entitlements(@Req() req: { user: JwtUserPayload }) {
    return this.orgService.getEntitlements(req.user.organizationId, req.user.sub);
  }

  @Get('sites')
  @ApiOperation({ summary: 'List sites in the organization' })
  listSites(@Req() req: { user: JwtUserPayload }) {
    return this.orgService.listSites(req.user.organizationId);
  }

  @Post('sites')
  @RequirePermission(PermissionAction.CONFIGURE_CAMERA)
  @ApiOperation({ summary: 'Create a new site' })
  createSite(@Req() req: { user: JwtUserPayload }, @Body() dto: CreateSiteDto) {
    return this.orgService.createSite(req.user.organizationId, dto);
  }

  @Get('users')
  @RequirePermission(PermissionAction.MANAGE_USERS)
  @ApiOperation({ summary: 'List users in the organization' })
  listUsers(@Req() req: { user: JwtUserPayload }) {
    return this.orgService.listUsers(req.user.organizationId);
  }

  @Post('users')
  @RequirePermission(PermissionAction.MANAGE_USERS)
  @ApiOperation({ summary: 'Create a user and assign a role' })
  createUser(@Req() req: { user: JwtUserPayload }, @Body() dto: CreateUserDto) {
    return this.orgService.createUser(req.user.organizationId, req.user.sub, dto);
  }

  @Patch('users/:userId')
  @RequirePermission(PermissionAction.MANAGE_USERS)
  @ApiOperation({ summary: 'Update user status, role, or site assignment' })
  updateUser(
    @Req() req: { user: JwtUserPayload },
    @Param('userId') userId: string,
    @Body() dto: UpdateUserDto,
  ) {
    return this.orgService.updateUser(req.user.organizationId, req.user.sub, userId, dto);
  }

  @Get('roles')
  @RequirePermission(PermissionAction.MANAGE_USERS)
  @ApiOperation({ summary: 'List system and custom roles' })
  listRoles(@Req() req: { user: JwtUserPayload }) {
    return this.orgService.listRoles(req.user.organizationId);
  }

  @Post('roles')
  @RequirePermission(PermissionAction.MANAGE_USERS)
  @ApiOperation({ summary: 'Create a custom role within organization action entitlements' })
  createRole(@Req() req: { user: JwtUserPayload }, @Body() dto: CreateRoleDto) {
    return this.orgService.createRole(req.user.organizationId, req.user.sub, dto);
  }

  @Patch('roles/:roleId')
  @RequirePermission(PermissionAction.MANAGE_USERS)
  @ApiOperation({ summary: 'Edit a custom role within organization action entitlements' })
  updateRole(
    @Req() req: { user: JwtUserPayload },
    @Param('roleId') roleId: string,
    @Body() dto: UpdateRoleDto,
  ) {
    return this.orgService.updateRole(req.user.organizationId, req.user.sub, roleId, dto);
  }
}
