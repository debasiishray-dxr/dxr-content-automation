import type { Request } from 'express';
import type { AuthUserDto } from '@dxr/shared';

export interface AuthContext {
  user: AuthUserDto;
  session: {
    id: string;
    expiresAt: string;
    createdAt: string;
  };
}

export interface AuthenticatedRequest extends Request {
  auth?: AuthContext;
}

export interface RequestClientMeta {
  ipAddress: string | null;
  userAgent: string | null;
}

export function extractRequestClientMeta(request: Request): RequestClientMeta {
  const ip = request.ip ?? request.socket.remoteAddress ?? null;
  const userAgentHeader = request.headers['user-agent'];
  const userAgent =
    typeof userAgentHeader === 'string' && userAgentHeader.trim().length > 0
      ? userAgentHeader.trim().slice(0, 512)
      : null;

  return {
    ipAddress: ip ? ip.slice(0, 64) : null,
    userAgent,
  };
}
