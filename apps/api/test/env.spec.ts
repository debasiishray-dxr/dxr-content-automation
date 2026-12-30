import { randomBytes } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { validateEnv } from '../src/config/env';

describe('validateEnv', () => {
  const baseEnv = {
    DATABASE_URL: 'postgresql://user:pass@localhost:5432/dxr_socialflow',
  };

  it('applies safe development defaults', () => {
    const env = validateEnv(baseEnv);
    expect(env.PORT).toBe(4000);
    expect(env.API_PREFIX).toBe('api/v1');
    expect(env.COOKIE_SECURE).toBe(false);
    expect(env.COOKIE_SAME_SITE).toBe('lax');
    expect(env.LOGIN_THROTTLE_LIMIT).toBe(5);
  });

  it('requires TOKEN_ENCRYPTION_KEY in production and defaults COOKIE_SECURE=true', () => {
    expect(() => validateEnv({ ...baseEnv, NODE_ENV: 'production' })).toThrow(
      /TOKEN_ENCRYPTION_KEY/,
    );

    const prodEnv = validateEnv({
      ...baseEnv,
      NODE_ENV: 'production',
      TOKEN_ENCRYPTION_KEY: randomBytes(32).toString('base64'),
    });
    expect(prodEnv.COOKIE_SECURE).toBe(true);
    expect(prodEnv.ENABLE_SWAGGER).toBe(false);
  });

  it('rejects malformed encryption key lengths and unsafe SameSite=none without Secure', () => {
    expect(() =>
      validateEnv({
        ...baseEnv,
        TOKEN_ENCRYPTION_KEY: randomBytes(16).toString('base64'),
      }),
    ).toThrow(/32 bytes/);

    expect(() =>
      validateEnv({
        ...baseEnv,
        COOKIE_SAME_SITE: 'none',
        COOKIE_SECURE: 'false',
      }),
    ).toThrow(/COOKIE_SECURE=true/);
  });
});
