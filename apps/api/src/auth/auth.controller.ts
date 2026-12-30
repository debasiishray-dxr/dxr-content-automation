import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiBody, ApiCookieAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { CookieOptions, Request, Response } from 'express';
import { LoginSchema, type AuthMeResponse, type LoginInput } from '@dxr/shared';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import type { AppEnv } from '../config/env';
import { AuthService } from './auth.service';
import { type AuthContext, extractRequestClientMeta } from './auth.types';
import { CurrentAuth } from './current-auth.decorator';
import { SessionGuard } from './session.guard';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  private readonly cookieName: string;
  private readonly cookieSecure: boolean;
  private readonly cookieSameSite: 'strict' | 'lax' | 'none';
  private readonly sessionTtlMs: number;

  constructor(
    private readonly authService: AuthService,
    configService: ConfigService<AppEnv, true>,
  ) {
    this.cookieName = configService.get('SESSION_COOKIE_NAME', { infer: true });
    this.cookieSecure = configService.get('COOKIE_SECURE', { infer: true });
    this.cookieSameSite = configService.get('COOKIE_SAME_SITE', { infer: true });
    this.sessionTtlMs = configService.get('SESSION_TTL_HOURS', { infer: true }) * 60 * 60 * 1000;
  }

  private getBaseCookieOptions(): CookieOptions {
    return {
      httpOnly: true,
      secure: this.cookieSecure,
      sameSite: this.cookieSameSite,
      path: '/',
    };
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @Throttle({
    default: {
      ttl: () => Number(process.env.LOGIN_THROTTLE_TTL_MS ?? 60000),
      limit: () => Number(process.env.LOGIN_THROTTLE_LIMIT ?? 5),
    },
  })
  @ApiOperation({ summary: 'Authenticate DXR administrator and issue an HttpOnly session cookie' })
  @ApiBody({
    schema: {
      type: 'object',
      required: ['email', 'password'],
      properties: {
        email: { type: 'string', format: 'email' },
        password: { type: 'string', format: 'password' },
      },
    },
  })
  @ApiResponse({ status: 200, description: 'Authenticated; session cookie set.' })
  @ApiResponse({ status: 401, description: 'Invalid credentials.' })
  @ApiResponse({ status: 429, description: 'Too many login attempts.' })
  async login(
    @Body(new ZodValidationPipe(LoginSchema)) body: LoginInput,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<AuthMeResponse> {
    const result = await this.authService.login(body, extractRequestClientMeta(request));

    response.cookie(this.cookieName, result.rawToken, {
      ...this.getBaseCookieOptions(),
      maxAge: this.sessionTtlMs,
      expires: result.expiresAt,
    });

    return result.auth;
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Revoke the active session and clear the session cookie' })
  async logout(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<{ loggedOut: true }> {
    const cookies = request.cookies as Record<string, string | undefined> | undefined;
    const rawToken = cookies?.[this.cookieName];
    await this.authService.logout(rawToken, extractRequestClientMeta(request));
    response.clearCookie(this.cookieName, this.getBaseCookieOptions());
    return { loggedOut: true };
  }

  @Get('me')
  @UseGuards(SessionGuard)
  @ApiCookieAuth()
  @ApiOperation({ summary: 'Return the currently authenticated administrator and session info' })
  getMe(@CurrentAuth() auth: AuthContext): AuthMeResponse {
    return auth;
  }
}
