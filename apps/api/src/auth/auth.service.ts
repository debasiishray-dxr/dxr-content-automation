import { Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { AuthMeResponse, AuthUserDto, LoginInput } from '@dxr/shared';
import { AuditService } from '../audit/audit.service';
import { verifyDummyPassword, verifyPassword } from '../common/password';
import { generateSessionToken, hashSessionToken } from '../common/session-token';
import type { AppEnv } from '../config/env';
import type { User } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { AuthContext, RequestClientMeta } from './auth.types';

export interface LoginResult {
  rawToken: string;
  expiresAt: Date;
  auth: AuthMeResponse;
}

function toAuthUserDto(user: User): AuthUserDto {
  return {
    id: user.id,
    email: user.email,
    displayName: user.displayName,
    isActive: user.isActive,
    lastLoginAt: user.lastLoginAt ? user.lastLoginAt.toISOString() : null,
    createdAt: user.createdAt.toISOString(),
  };
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  private readonly sessionTtlMs: number;
  private readonly cookieName: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
    configService: ConfigService<AppEnv, true>,
  ) {
    this.sessionTtlMs = configService.get('SESSION_TTL_HOURS', { infer: true }) * 60 * 60 * 1000;
    this.cookieName = configService.get('SESSION_COOKIE_NAME', { infer: true });
  }

  getCookieName(): string {
    return this.cookieName;
  }

  async login(input: LoginInput, meta: RequestClientMeta): Promise<LoginResult> {
    const email = input.email.toLowerCase();
    const user = await this.prisma.user.findUnique({ where: { email } });

    if (!user || !user.isActive) {
      await verifyDummyPassword(input.password);
      await this.auditService.record({
        actorUserId: user?.id ?? null,
        action: 'AUTH_LOGIN_FAILED',
        entityType: 'Session',
        status: 'FAILURE',
        metadata: { reason: user ? 'account_disabled' : 'invalid_credentials' },
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      });
      throw new UnauthorizedException('Invalid email or password.');
    }

    const passwordValid = await verifyPassword(user.passwordHash, input.password);
    if (!passwordValid) {
      await this.auditService.record({
        actorUserId: user.id,
        action: 'AUTH_LOGIN_FAILED',
        entityType: 'Session',
        status: 'FAILURE',
        metadata: { reason: 'invalid_credentials' },
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      });
      throw new UnauthorizedException('Invalid email or password.');
    }

    const rawToken = generateSessionToken();
    const tokenHash = hashSessionToken(rawToken);
    const expiresAt = new Date(Date.now() + this.sessionTtlMs);
    const now = new Date();

    const [session, updatedUser] = await this.prisma.$transaction([
      this.prisma.session.create({
        data: {
          userId: user.id,
          tokenHash,
          expiresAt,
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent,
        },
      }),
      this.prisma.user.update({
        where: { id: user.id },
        data: { lastLoginAt: now },
      }),
    ]);

    // Best-effort cleanup of expired/old revoked sessions for hygiene.
    this.prisma.session
      .deleteMany({
        where: {
          expiresAt: { lt: now },
        },
      })
      .catch((error: unknown) => {
        this.logger.warn(
          `Expired session cleanup failed: ${error instanceof Error ? error.message : 'unknown'}`,
        );
      });

    await this.auditService.record({
      actorUserId: user.id,
      action: 'AUTH_LOGIN_SUCCESS',
      entityType: 'Session',
      entityId: session.id,
      status: 'SUCCESS',
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return {
      rawToken,
      expiresAt,
      auth: {
        user: toAuthUserDto(updatedUser),
        session: {
          id: session.id,
          expiresAt: session.expiresAt.toISOString(),
          createdAt: session.createdAt.toISOString(),
        },
      },
    };
  }

  async validateSessionToken(rawToken: string | undefined): Promise<AuthContext | null> {
    if (!rawToken || rawToken.length < 16 || rawToken.length > 256) {
      return null;
    }

    const tokenHash = hashSessionToken(rawToken);
    const session = await this.prisma.session.findUnique({
      where: { tokenHash },
      include: { user: true },
    });

    if (!session || session.revokedAt !== null || session.expiresAt <= new Date()) {
      return null;
    }

    if (!session.user.isActive) {
      return null;
    }

    return {
      user: toAuthUserDto(session.user),
      session: {
        id: session.id,
        expiresAt: session.expiresAt.toISOString(),
        createdAt: session.createdAt.toISOString(),
      },
    };
  }

  async logout(rawToken: string | undefined, meta: RequestClientMeta): Promise<void> {
    if (!rawToken || rawToken.length < 16 || rawToken.length > 256) {
      return;
    }

    const tokenHash = hashSessionToken(rawToken);
    const session = await this.prisma.session.findUnique({ where: { tokenHash } });
    if (!session || session.revokedAt !== null) {
      return;
    }

    await this.prisma.session.update({
      where: { id: session.id },
      data: { revokedAt: new Date() },
    });

    await this.auditService.record({
      actorUserId: session.userId,
      action: 'AUTH_LOGOUT',
      entityType: 'Session',
      entityId: session.id,
      status: 'SUCCESS',
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
  }
}
