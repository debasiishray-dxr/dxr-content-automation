import { describe, expect, it } from 'vitest';
import {
  AuditQuerySchema,
  LoginSchema,
  PlatformSchema,
  SUPPORTED_PLATFORMS,
  UpdateBrandProfileSchema,
} from '../src';

describe('@dxr/shared platforms and schemas', () => {
  it('defines exactly the four approved platforms and excludes TikTok and X', () => {
    expect(SUPPORTED_PLATFORMS).toEqual(['INSTAGRAM', 'FACEBOOK', 'YOUTUBE', 'WHATSAPP_CHANNEL']);
    expect(PlatformSchema.safeParse('TIKTOK').success).toBe(false);
    expect(PlatformSchema.safeParse('X').success).toBe(false);
    expect(PlatformSchema.safeParse('TWITTER').success).toBe(false);
  });

  it('normalizes login email and rejects invalid inputs', () => {
    const parsed = LoginSchema.parse({
      email: '  Admin@DXR.Local ',
      password: 'correct-horse-battery-staple',
    });
    expect(parsed.email).toBe('admin@dxr.local');
    expect(LoginSchema.safeParse({ email: 'not-an-email', password: 'pw' }).success).toBe(false);
    expect(LoginSchema.safeParse({ email: 'a@b.co', password: '' }).success).toBe(false);
  });

  it('validates brand profile updates and blocks empty payloads or invalid URLs', () => {
    expect(UpdateBrandProfileSchema.safeParse({}).success).toBe(false);
    expect(
      UpdateBrandProfileSchema.safeParse({ primaryWebsiteUrl: 'javascript:alert(1)' }).success,
    ).toBe(false);

    const parsed = UpdateBrandProfileSchema.parse({
      brandName: 'DXR Studios',
      tagline: '',
      primaryWebsiteUrl: 'https://example.com',
      brandColors: { primary: '#0F766E' },
    });
    expect(parsed.tagline).toBeNull();
    expect(parsed.brandColors?.primary).toBe('#0F766E');
  });

  it('applies pagination defaults and bounds on audit queries', () => {
    const parsed = AuditQuerySchema.parse({});
    expect(parsed).toEqual({ page: 1, limit: 20 });
    expect(AuditQuerySchema.safeParse({ limit: 500 }).success).toBe(false);
    expect(AuditQuerySchema.parse({ status: 'FAILURE', page: '2', limit: '10' })).toEqual({
      page: 2,
      limit: 10,
      status: 'FAILURE',
    });
  });
});
