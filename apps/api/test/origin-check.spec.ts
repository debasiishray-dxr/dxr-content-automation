import type { NextFunction, Request, Response } from 'express';
import { describe, expect, it, vi } from 'vitest';
import { createOriginCheckMiddleware } from '../src/common/origin-check.middleware';

function mockReq(method: string, headers: Record<string, string | undefined>): Request {
  return {
    method,
    headers,
    originalUrl: '/api/v1/auth/login?foo=bar',
  } as unknown as Request;
}

function mockRes() {
  const res = {
    statusCode: 200,
    body: undefined as unknown,
    status(code: number) {
      this.statusCode = code;
      return this;
    },
    json(payload: unknown) {
      this.body = payload;
      return this;
    },
  };
  return res as unknown as Response & { statusCode: number; body: Record<string, unknown> };
}

function makeNext() {
  return vi.fn() as unknown as NextFunction;
}

describe('createOriginCheckMiddleware', () => {
  const middleware = createOriginCheckMiddleware(['http://localhost:3000']);

  it('allows safe GET requests regardless of Origin', () => {
    const next = makeNext();
    middleware(mockReq('GET', { origin: 'https://evil.example' }), mockRes(), next);
    expect(next).toHaveBeenCalledOnce();
  });

  it('allows unsafe requests from allowlisted Origin or Referer', () => {
    const next1 = makeNext();
    middleware(mockReq('POST', { origin: 'http://localhost:3000' }), mockRes(), next1);
    expect(next1).toHaveBeenCalledOnce();

    const next2 = makeNext();
    middleware(
      mockReq('PATCH', { referer: 'http://localhost:3000/brand?saved=1' }),
      mockRes(),
      next2,
    );
    expect(next2).toHaveBeenCalledOnce();
  });

  it('allows non-browser requests that omit both Origin and Referer', () => {
    const next = makeNext();
    middleware(mockReq('POST', {}), mockRes(), next);
    expect(next).toHaveBeenCalledOnce();
  });

  it('blocks unsafe requests from disallowed Origin or Referer with 403', () => {
    const next = makeNext();
    const res = mockRes();
    middleware(mockReq('POST', { origin: 'https://evil.example' }), res, next);
    expect(next).not.toHaveBeenCalled();
    expect(res.statusCode).toBe(403);
    expect(res.body.path).toBe('/api/v1/auth/login');
  });
});
