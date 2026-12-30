import { z } from 'zod';

export const MEDIA_CATEGORIES = ['IMAGE', 'VIDEO', 'AUDIO'] as const;
export type MediaCategory = (typeof MEDIA_CATEGORIES)[number];
export const MediaCategorySchema = z.enum(MEDIA_CATEGORIES);

export const MEDIA_PROCESSING_STATUSES = ['READY', 'PENDING', 'PROCESSING', 'FAILED'] as const;
export type MediaProcessingStatus = (typeof MEDIA_PROCESSING_STATUSES)[number];
export const MediaProcessingStatusSchema = z.enum(MEDIA_PROCESSING_STATUSES);

const MIB = 1024 * 1024;

export const MEDIA_MAX_FILE_SIZE_BYTES: Readonly<Record<MediaCategory, number>> = {
  IMAGE: 20 * MIB, // 20 MiB
  AUDIO: 50 * MIB, // 50 MiB
  VIDEO: 100 * MIB, // 100 MiB
};

export const MEDIA_GLOBAL_MAX_UPLOAD_BYTES = Math.max(
  MEDIA_MAX_FILE_SIZE_BYTES.IMAGE,
  MEDIA_MAX_FILE_SIZE_BYTES.AUDIO,
  MEDIA_MAX_FILE_SIZE_BYTES.VIDEO,
);

export interface SupportedMediaFormat {
  mimeType: string;
  category: MediaCategory;
  extensions: readonly string[];
  label: string;
}

export const SUPPORTED_MEDIA_FORMATS: readonly SupportedMediaFormat[] = [
  // Images
  { mimeType: 'image/jpeg', category: 'IMAGE', extensions: ['.jpg', '.jpeg'], label: 'JPEG' },
  { mimeType: 'image/png', category: 'IMAGE', extensions: ['.png'], label: 'PNG' },
  { mimeType: 'image/webp', category: 'IMAGE', extensions: ['.webp'], label: 'WebP' },
  { mimeType: 'image/gif', category: 'IMAGE', extensions: ['.gif'], label: 'GIF' },
  // Videos
  { mimeType: 'video/mp4', category: 'VIDEO', extensions: ['.mp4'], label: 'MP4' },
  { mimeType: 'video/webm', category: 'VIDEO', extensions: ['.webm'], label: 'WebM' },
  { mimeType: 'video/quicktime', category: 'VIDEO', extensions: ['.mov'], label: 'MOV' },
  // Audio
  { mimeType: 'audio/mpeg', category: 'AUDIO', extensions: ['.mp3'], label: 'MP3' },
  { mimeType: 'audio/wav', category: 'AUDIO', extensions: ['.wav'], label: 'WAV' },
  { mimeType: 'audio/mp4', category: 'AUDIO', extensions: ['.m4a'], label: 'M4A' },
  { mimeType: 'audio/aac', category: 'AUDIO', extensions: ['.aac'], label: 'AAC' },
  { mimeType: 'audio/ogg', category: 'AUDIO', extensions: ['.ogg'], label: 'OGG' },
  { mimeType: 'audio/flac', category: 'AUDIO', extensions: ['.flac'], label: 'FLAC' },
];

export const ACCEPTED_MEDIA_INPUT_ATTR = SUPPORTED_MEDIA_FORMATS.flatMap((format) => [
  format.mimeType,
  ...format.extensions,
]).join(',');

export const MediaQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(60).default(24),
  category: MediaCategorySchema.optional(),
  search: z
    .string()
    .trim()
    .max(120)
    .optional()
    .transform((value) => (value ? value : undefined)),
});

export type MediaQueryInput = z.infer<typeof MediaQuerySchema>;
