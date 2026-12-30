import type { ArgumentsHost } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { GlobalExceptionFilter } from '../src/common/global-exception.filter';

function createMockHost(originalUrl = '/api/v1/auth/login?secret=should-not-echo') {
  const json = vi.fn();
  const status = vi.fn().mockReturnValue({ json });
  const host = {
    switchToHttp: () => ({
      getResponse: () => ({ status }),
      getRequest: () => ({ method: 'POST', originalUrl }),
    }),
  } as unknown as ArgumentsHost;
  return { host, status, json };
}

describe('GlobalExceptionFilter', () => {
  const filter = new GlobalExceptionFilter();

  it('maps body-parser entity.parse.failed errors to 400 and strips query strings', () => {
    const { host, status, json } = createMockHost();
    const err = Object.assign(new SyntaxError('Unexpected token'), {
      type: 'entity.parse.failed',
      status: 400,
    });

    filter.catch(err, host);

    expect(status).toHaveBeenCalledWith(400);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: 400,
        error: 'Bad Request',
        message: 'Malformed JSON request body.',
        path: '/api/v1/auth/login',
      }),
    );
  });

  it('maps entity.too.large errors to 413', () => {
    const { host, status, json } = createMockHost();
    const err = Object.assign(new Error('request entity too large'), {
      type: 'entity.too.large',
      status: 413,
    });

    filter.catch(err, host);

    expect(status).toHaveBeenCalledWith(413);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: 413,
        error: 'Payload Too Large',
      }),
    );
  });

  it('hides internal error messages and stack traces on unexpected 500 errors', () => {
    const { host, status, json } = createMockHost();
    filter.catch(new Error('sensitive internal db detail'), host);

    expect(status).toHaveBeenCalledWith(500);
    const payload = json.mock.calls[0]?.[0] as Record<string, unknown>;
    expect(payload.message).toBe('An unexpected error occurred.');
    expect(payload.stack).toBeUndefined();
    expect(JSON.stringify(payload)).not.toContain('sensitive internal db detail');
  });
});
