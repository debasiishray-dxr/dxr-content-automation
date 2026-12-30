import { z } from 'zod';

/**
 * Supported social platforms for DXR SocialFlow AI.
 * TikTok and X are explicitly excluded by product scope.
 */
export const SUPPORTED_PLATFORMS = [
  'INSTAGRAM',
  'FACEBOOK',
  'YOUTUBE',
  'WHATSAPP_CHANNEL',
] as const;

export type Platform = (typeof SUPPORTED_PLATFORMS)[number];

export const PlatformSchema = z.enum(SUPPORTED_PLATFORMS);

export const CONNECTION_STATUSES = [
  'NOT_CONNECTED',
  'CONNECTED',
  'EXPIRED',
  'ERROR',
  'DISCONNECTED',
] as const;

export type ConnectionStatus = (typeof CONNECTION_STATUSES)[number];

export const ConnectionStatusSchema = z.enum(CONNECTION_STATUSES);

export const AUDIT_STATUSES = ['SUCCESS', 'FAILURE'] as const;

export type AuditStatus = (typeof AUDIT_STATUSES)[number];

export const AuditStatusSchema = z.enum(AUDIT_STATUSES);

export interface PlatformMetadata {
  id: Platform;
  name: string;
  shortLabel: string;
  description: string;
  integrationNote: string;
  accountLimit: 1;
}

export const PLATFORM_METADATA: Readonly<Record<Platform, PlatformMetadata>> = {
  INSTAGRAM: {
    id: 'INSTAGRAM',
    name: 'Instagram',
    shortLabel: 'IG',
    description: 'Reels, carousels, image posts, and stories via Instagram Graph API.',
    integrationNote: 'OAuth integration planned for a later phase.',
    accountLimit: 1,
  },
  FACEBOOK: {
    id: 'FACEBOOK',
    name: 'Facebook',
    shortLabel: 'FB',
    description: 'Page posts, videos, and scheduled updates via Meta Graph API.',
    integrationNote: 'OAuth integration planned for a later phase.',
    accountLimit: 1,
  },
  YOUTUBE: {
    id: 'YOUTUBE',
    name: 'YouTube',
    shortLabel: 'YT',
    description: 'Videos, Shorts, titles, and descriptions via YouTube Data API v3.',
    integrationNote: 'OAuth integration planned for a later phase.',
    accountLimit: 1,
  },
  WHATSAPP_CHANNEL: {
    id: 'WHATSAPP_CHANNEL',
    name: 'WhatsApp Channel',
    shortLabel: 'WA',
    description: 'Broadcast updates and announcements to your official WhatsApp Channel.',
    integrationNote: 'Channel integration planned for a later phase.',
    accountLimit: 1,
  },
};
