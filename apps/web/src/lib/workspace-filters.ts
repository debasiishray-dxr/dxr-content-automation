import { SUPPORTED_PLATFORMS, type Platform } from '@dxr/shared';

export type MediaTypeFilter = 'ALL' | 'IMAGE' | 'VIDEO' | 'AUDIO';
export type ViewMode = 'grid' | 'list';

export type DraftStatusFilter = 'ALL' | 'IDEA' | 'DRAFT' | 'IN_REVIEW' | 'READY';

export interface MediaAssetItem {
  id: string;
  filename: string;
  type: Exclude<MediaTypeFilter, 'ALL'>;
  mimeType: string;
  sizeBytes: number;
  targetPlatforms: Platform[];
  uploadedAt: string;
}

export interface DraftItem {
  id: string;
  title: string;
  body: string;
  status: Exclude<DraftStatusFilter, 'ALL'>;
  platforms: Platform[];
  updatedAt: string;
}

export interface PlatformPreviewSpec {
  platform: Platform;
  label: string;
  aspectHint: string;
  captionGuidance: string;
  primarySlotLabel: string;
}

export const PLATFORM_PREVIEW_SPECS: ReadonlyArray<PlatformPreviewSpec> = [
  {
    platform: 'INSTAGRAM',
    label: 'Instagram',
    aspectHint: '4:5 Portrait or 9:16 Reel',
    captionGuidance: 'Up to 2,200 characters; hook in first 125 chars.',
    primarySlotLabel: 'Caption & Hashtags',
  },
  {
    platform: 'FACEBOOK',
    label: 'Facebook',
    aspectHint: '1:1 Square or 16:9 Landscape',
    captionGuidance: 'Concise opener with clear link or call to action.',
    primarySlotLabel: 'Page Post Copy',
  },
  {
    platform: 'YOUTUBE',
    label: 'YouTube',
    aspectHint: '16:9 Video or 9:16 Short',
    captionGuidance: 'Title up to 100 chars; description up to 5,000 chars.',
    primarySlotLabel: 'Video Title & Description',
  },
  {
    platform: 'WHATSAPP_CHANNEL',
    label: 'WhatsApp Channel',
    aspectHint: 'Square/Portrait Media or Text Broadcast',
    captionGuidance: 'Short scannable broadcast with optional single link.',
    primarySlotLabel: 'Broadcast Message',
  },
];

export function filterMediaAssets(
  items: MediaAssetItem[],
  query: string,
  mediaType: MediaTypeFilter,
  platform: Platform | 'ALL',
): MediaAssetItem[] {
  const normalized = query.trim().toLowerCase();
  return items.filter((item) => {
    if (mediaType !== 'ALL' && item.type !== mediaType) return false;
    if (platform !== 'ALL' && !item.targetPlatforms.includes(platform)) return false;
    if (normalized && !item.filename.toLowerCase().includes(normalized)) return false;
    return true;
  });
}

export function filterDrafts(
  items: DraftItem[],
  query: string,
  status: DraftStatusFilter,
  platform: Platform | 'ALL',
): DraftItem[] {
  const normalized = query.trim().toLowerCase();
  return items.filter((item) => {
    if (status !== 'ALL' && item.status !== status) return false;
    if (platform !== 'ALL' && !item.platforms.includes(platform)) return false;
    if (
      normalized &&
      !item.title.toLowerCase().includes(normalized) &&
      !item.body.toLowerCase().includes(normalized)
    ) {
      return false;
    }
    return true;
  });
}

export function isSupportedPlatformFilter(value: string): value is Platform | 'ALL' {
  return value === 'ALL' || (SUPPORTED_PLATFORMS as readonly string[]).includes(value);
}
