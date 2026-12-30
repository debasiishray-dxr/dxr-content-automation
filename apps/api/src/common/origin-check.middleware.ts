import { Logger } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';

const UNSAFE_METHODS = new Set(['POST', 'PATCH', 'PUT', 'DELETE']);
const originLogger = new Logger('OriginCheck');

function extractOrigin(headerValue: string | undefined): string | null {
  if (!headerValue) return null;
  try {
    return new URL(headerValue).origin;
  } catch {
    return null;
  }
}

/**
 * Defense-in-depth CSRF protection for cookie-authenticated endpoints.
 * When a browser sends an unsafe request carrying an Origin or Referer header,
 * reject it with 403 unless the origin matches the configured allowlist.
 * Non-browser API clients that omit both Origin and Referer are unaffected.
 */
export function createOriginCheckMiddleware(allowedOrigins: string[]) {
  const allowSet = new Set(allowedOrigins.map((origin) => origin.replace(/\/+$/, '')));

  return (request: Request, response: Response, next: NextFunction): void => {
    if (!UNSAFE_METHODS.has(request.method.toUpperCase())) {
      next();
      return;
    }

    const originHeader = request.headers.origin;
    const refererHeader =
      typeof request.headers.referer === 'string' ? request.headers.referer : undefined;

    if (!originHeader && !refererHeader) {
      next();
      return;
    }

    const requestOrigin = extractOrigin(originHeader ?? refererHeader);
    if (!requestOrigin || !allowSet.has(requestOrigin)) {
      const safePath = request.originalUrl.split('?')[0];
      originLogger.warn(
        `Rejected cross-origin ${request.method} ${safePath} (origin=${originHeader ? String(originHeader).slice(0, 120) : 'none'})`,
      );
      response.status(403).json({
        statusCode: 403,
        error: 'Forbidden',
        message: 'Cross-origin request rejected.',
        timestamp: new Date().toISOString(),
        path: safePath,
      });
      return;
    }

    next();
  };
}
