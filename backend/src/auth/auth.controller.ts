import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  Post,
  Patch,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import type { CookieOptions, Request, Response } from 'express';

import type { Environment } from '../config/environment';
import { AuthService } from './auth.service';
import { loginSchema } from './login.schema';
import { registrationSchema } from './registration.schema';
import { profileSchema } from './profile.schema';
import { SameOriginGuard } from './same-origin.guard';
import { SESSION_COOKIE, SESSION_TTL_SECONDS } from './session.constants';
import {
  readSessionCookie,
  SessionGuard,
  type SessionRequest,
} from './session.guard';
import { SessionService } from './session.service';

@Controller('auth')
@UseGuards(SameOriginGuard)
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly sessions: SessionService,
    private readonly config: ConfigService<Environment, true>,
  ) {}

  private cookieOptions(): CookieOptions {
    return {
      httpOnly: true,
      secure: this.config.get('NODE_ENV', { infer: true }) === 'production',
      sameSite: 'lax',
      path: '/api',
    };
  }

  @Post('register')
  @Header('Cache-Control', 'no-store')
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  async register(
    @Body() body: unknown,
    @Res({ passthrough: true }) response: Response,
  ) {
    const result = registrationSchema.safeParse(body);

    if (!result.success) {
      const fieldErrors = result.error.flatten().fieldErrors;
      throw new BadRequestException({
        message: 'Проверьте данные формы',
        fieldErrors,
      });
    }

    const { user, token } = await this.auth.register(result.data);
    response.cookie(SESSION_COOKIE, token, {
      ...this.cookieOptions(),
      maxAge: SESSION_TTL_SECONDS * 1000,
    });
    return user;
  }

  @Post('login')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  async login(
    @Body() body: unknown,
    @Res({ passthrough: true }) response: Response,
  ) {
    const result = loginSchema.safeParse(body);
    if (!result.success)
      throw new BadRequestException('Проверьте email и пароль');
    const { user, token } = await this.auth.login(result.data);
    response.cookie(SESSION_COOKIE, token, {
      ...this.cookieOptions(),
      maxAge: SESSION_TTL_SECONDS * 1000,
    });
    return user;
  }

  @Get('me')
  @Header('Cache-Control', 'no-store')
  @UseGuards(SessionGuard)
  me(@Req() request: SessionRequest) {
    return request.session.user;
  }

  @Patch('me')
  @Header('Cache-Control', 'no-store')
  @UseGuards(SessionGuard)
  updateProfile(@Req() request: SessionRequest, @Body() body: unknown) {
    const result = profileSchema.safeParse(body);
    if (!result.success) throw new BadRequestException('Проверьте имя');
    return this.auth.updateProfile(request.session.user.id, result.data);
  }

  @Post('logout')
  @HttpCode(204)
  @Header('Cache-Control', 'no-store')
  async logout(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    await this.sessions.revoke(readSessionCookie(request));
    response.clearCookie(SESSION_COOKIE, this.cookieOptions());
  }
}
