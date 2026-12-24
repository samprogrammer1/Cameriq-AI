import { Body, Controller, Post, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtUserPayload } from '@cameriq/shared-types';
import { PermissionAction } from '@prisma/client';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RequirePermission } from '../rbac/permissions.decorator';
import { PermissionsGuard } from '../rbac/permissions.guard';
import { AssistantChatDto, GenerateReportDto, NaturalSearchDto } from './assistant.dto';
import { AssistantService } from './assistant.service';

@ApiTags('AI Assistant, Search & Reports')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller()
export class AssistantController {
  constructor(private readonly assistantService: AssistantService) {}

  @Post('assistant/chat')
  @ApiOperation({ summary: 'Permission-scoped natural-language AI assistant' })
  chat(@Req() req: { user: JwtUserPayload }, @Body() dto: AssistantChatDto) {
    return this.assistantService.chat(req.user.organizationId, req.user.sub, dto);
  }

  @Post('search/natural')
  @ApiOperation({ summary: 'Hybrid natural-language video event search (permission-scoped)' })
  naturalSearch(@Req() req: { user: JwtUserPayload }, @Body() dto: NaturalSearchDto) {
    return this.assistantService.naturalSearch(req.user.organizationId, req.user.sub, dto);
  }

  @Post('reports/generate')
  @RequirePermission(PermissionAction.EXPORT_REPORTS)
  @ApiOperation({ summary: 'Generate structured & AI-summarized operational report' })
  generateReport(@Req() req: { user: JwtUserPayload }, @Body() dto: GenerateReportDto) {
    return this.assistantService.generateReport(req.user.organizationId, req.user.sub, dto);
  }
}
