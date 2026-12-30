import { describe, expect, it } from 'vitest';
import { NAV_ITEMS, resolveNavItem } from '../src/lib/navigation';
import {
  filterDrafts,
  filterMediaAssets,
  isSupportedPlatformFilter,
  PLATFORM_PREVIEW_SPECS,
  type DraftItem,
  type MediaAssetItem,
} from '../src/lib/workspace-filters';

describe('navigation config', () => {
  it('defines all expected Phase 2 routes with unique hrefs', () => {
    const hrefs = NAV_ITEMS.map((item) => item.href);
    expect(hrefs).toEqual(['/', '/drafts', '/media', '/accounts', '/brand', '/audit', '/settings']);
    expect(new Set(hrefs).size).toBe(hrefs.length);
  });

  it('resolves exact and nested paths safely', () => {
    expect(resolveNavItem('/').label).toBe('Overview');
    expect(resolveNavItem('/media').label).toBe('Media Library');
    expect(resolveNavItem('/drafts').label).toBe('Content Drafts');
    expect(resolveNavItem('/brand').label).toBe('Brand Profile');
    expect(resolveNavItem('/unknown').label).toBe('Overview');
  });
});

describe('workspace filters and platform specs', () => {
  it('includes exactly the four supported platforms and excludes TikTok and X', () => {
    expect(PLATFORM_PREVIEW_SPECS.map((s) => s.platform)).toEqual([
      'INSTAGRAM',
      'FACEBOOK',
      'YOUTUBE',
      'WHATSAPP_CHANNEL',
    ]);
    expect(isSupportedPlatformFilter('INSTAGRAM')).toBe(true);
    expect(isSupportedPlatformFilter('ALL')).toBe(true);
    expect(isSupportedPlatformFilter('TIKTOK')).toBe(false);
    expect(isSupportedPlatformFilter('X')).toBe(false);
  });

  it('filters media assets by query, media type, and target platform', () => {
    const items: MediaAssetItem[] = [
      {
        id: '1',
        filename: 'studio-reel.mp4',
        type: 'VIDEO',
        mimeType: 'video/mp4',
        sizeBytes: 1024,
        targetPlatforms: ['INSTAGRAM', 'YOUTUBE'],
        uploadedAt: '2026-12-30T10:00:00.000Z',
      },
      {
        id: '2',
        filename: 'cover-art.png',
        type: 'IMAGE',
        mimeType: 'image/png',
        sizeBytes: 512,
        targetPlatforms: ['FACEBOOK'],
        uploadedAt: '2026-12-30T10:00:00.000Z',
      },
    ];

    expect(filterMediaAssets(items, 'reel', 'VIDEO', 'YOUTUBE')).toHaveLength(1);
    expect(filterMediaAssets(items, 'cover', 'VIDEO', 'ALL')).toHaveLength(0);
    expect(filterMediaAssets(items, '', 'ALL', 'FACEBOOK')).toHaveLength(1);
  });

  it('filters content drafts by query, status, and platform', () => {
    const drafts: DraftItem[] = [
      {
        id: '1',
        title: 'Release teaser',
        body: 'Acoustic session drop Friday',
        status: 'DRAFT',
        platforms: ['INSTAGRAM', 'WHATSAPP_CHANNEL'],
        updatedAt: '2026-12-30T10:00:00.000Z',
      },
      {
        id: '2',
        title: 'Synth breakdown',
        body: 'Behind the mix',
        status: 'IDEA',
        platforms: ['YOUTUBE'],
        updatedAt: '2026-12-30T10:00:00.000Z',
      },
    ];

    expect(filterDrafts(drafts, 'acoustic', 'DRAFT', 'INSTAGRAM')).toHaveLength(1);
    expect(filterDrafts(drafts, 'synth', 'DRAFT', 'YOUTUBE')).toHaveLength(0);
    expect(filterDrafts(drafts, '', 'IDEA', 'YOUTUBE')).toHaveLength(1);
  });
});
