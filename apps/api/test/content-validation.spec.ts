import {
  ApproveVariantSchema,
  CreateContentPostSchema,
  PLATFORM_CONTENT_RULES,
  validateVariantContent,
  VariantDraftInputSchema,
} from '@dxr/shared';
import { describe, expect, it } from 'vitest';

describe('Content Studio shared validation rules', () => {
  it('supports exactly Instagram, Facebook, YouTube, and WhatsApp Channel', () => {
    expect(Object.keys(PLATFORM_CONTENT_RULES).sort()).toEqual([
      'FACEBOOK',
      'INSTAGRAM',
      'WHATSAPP_CHANNEL',
      'YOUTUBE',
    ]);

    const tiktok = CreateContentPostSchema.safeParse({
      title: 'Test',
      platforms: ['TIKTOK'],
    });
    expect(tiktok.success).toBe(false);

    const x = CreateContentPostSchema.safeParse({
      title: 'Test',
      platforms: ['X'],
    });
    expect(x.success).toBe(false);
  });

  it('rejects over-limit captions without silently truncating', () => {
    const tooLongIg = 'a'.repeat(2201);
    const parsed = VariantDraftInputSchema.safeParse({
      platform: 'INSTAGRAM',
      caption: tooLongIg,
      mediaAssetIds: [],
    });
    expect(parsed.success).toBe(false);

    const issues = validateVariantContent('INSTAGRAM', {
      title: null,
      caption: tooLongIg,
      mediaCategories: [],
    });
    expect(issues).toHaveLength(1);
    expect(issues[0]?.field).toBe('caption');
    expect(issues[0]?.message).toContain('2,200');
  });

  it('enforces YouTube title limit (100) and max 1 video attachment', () => {
    const longTitle = 'T'.repeat(101);
    const issues = validateVariantContent('YOUTUBE', {
      title: longTitle,
      caption: 'Valid description',
      mediaCategories: ['VIDEO', 'VIDEO'],
    });
    expect(issues.some((i) => i.field === 'title')).toBe(true);
    expect(issues.some((i) => i.message.includes('at most 1 video'))).toBe(true);

    const validYt = validateVariantContent('YOUTUBE', {
      title: 'Valid title',
      caption: 'Valid description',
      mediaCategories: ['VIDEO', 'IMAGE'],
    });
    expect(validYt).toEqual([]);
  });

  it('enforces platform-specific media categories and attachment counts', () => {
    const igAudio = validateVariantContent('INSTAGRAM', {
      title: null,
      caption: 'Hi',
      mediaCategories: ['AUDIO'],
    });
    expect(igAudio.some((i) => i.message.includes('does not support audio'))).toBe(true);

    const waAudio = validateVariantContent('WHATSAPP_CHANNEL', {
      title: null,
      caption: 'Voice note broadcast',
      mediaCategories: ['AUDIO'],
    });
    expect(waAudio).toEqual([]);

    const waTwo = validateVariantContent('WHATSAPP_CHANNEL', {
      title: null,
      caption: 'Too many',
      mediaCategories: ['IMAGE', 'IMAGE'],
    });
    expect(waTwo.some((i) => i.message.includes('at most 1 media attachment'))).toBe(true);
  });

  it('requires positive integer revisionNumber for variant approval', () => {
    expect(ApproveVariantSchema.safeParse({ revisionNumber: 0 }).success).toBe(false);
    expect(ApproveVariantSchema.safeParse({ revisionNumber: 2, note: 'Looks sharp' }).success).toBe(
      true,
    );
  });
});
