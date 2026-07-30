import { Body, Controller, Get, HttpCode, HttpStatus, Post, Req } from '@nestjs/common';
import type { Request } from 'express';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import type { AuthenticatedUser } from '../../common/auth/auth.types';
import { AuthService, type RequestMeta } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { LogoutDto } from './dto/logout.dto';
import { RefreshTokenDto } from './dto/refresh-token.dto';
import { TelegramAuthDto } from './dto/telegram-auth.dto';

function requestMeta(req: Request): RequestMeta {
  return { ip: req.ip, userAgent: req.headers['user-agent'] };
}

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Post('login')
  login(@Body() dto: LoginDto, @Req() req: Request) {
    return this.authService.login(dto, requestMeta(req));
  }

  @Public()
  @Post('telegram')
  telegram(@Body() dto: TelegramAuthDto, @Req() req: Request) {
    return this.authService.telegramLogin(dto, requestMeta(req));
  }

  @Public()
  @Post('refresh')
  refresh(@Body() dto: RefreshTokenDto, @Req() req: Request) {
    return this.authService.refresh(dto, requestMeta(req));
  }

  // Public: identity for this endpoint is the refresh token in the body, not
  // the (possibly already-expired) access token — a user must be able to log
  // out even when their session has technically expired.
  @Public()
  @HttpCode(HttpStatus.NO_CONTENT)
  @Post('logout')
  async logout(@Body() dto: LogoutDto) {
    await this.authService.logout(dto);
  }

  // Not @Public — exercises the full JwtAuthGuard -> TenantContextInterceptor
  // pipeline (fresh DB-loaded roles/permissions, never trusting the JWT
  // payload alone). The web app calls this once after login to bootstrap
  // the session (who am I, what can I do).
  @Get('me')
  me(@CurrentUser() user: AuthenticatedUser) {
    return user;
  }
}
