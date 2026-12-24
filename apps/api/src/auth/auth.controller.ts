import { Body, Controller, ForbiddenException, Get, HttpCode, HttpStatus, Post, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtUserPayload } from '@cameriq/shared-types';
import { LoginDto, RefreshTokenDto, RegisterOrgDto } from './auth.dto';
import { AuthService } from './auth.service';
import { JwtAuthGuard } from './jwt-auth.guard';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  @ApiOperation({ summary: 'Register a new organization and owner account (disabled unless ALLOW_PUBLIC_ORG_REGISTRATION=true)' })
  register(@Body() dto: RegisterOrgDto) {
    if (process.env.ALLOW_PUBLIC_ORG_REGISTRATION !== 'true') {
      throw new ForbiddenException(
        'Self-serve organization creation is disabled. Organizations are provisioned by Cameriq AI Super Admin.',
      );
    }
    return this.authService.registerOrganization(dto);
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Authenticate user and issue JWT tokens' })
  login(@Body() dto: LoginDto) {
    return this.authService.login(dto);
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Rotate refresh token and issue new access token' })
  refresh(@Body() dto: RefreshTokenDto) {
    return this.authService.refresh(dto.refreshToken);
  }

  @Post('logout')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Revoke user refresh token' })
  async logout(@Req() req: { user: JwtUserPayload }) {
    await this.authService.logout(req.user.sub);
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get authenticated user profile and roles' })
  me(@Req() req: { user: JwtUserPayload }) {
    return this.authService.getMe(req.user.sub);
  }
}
