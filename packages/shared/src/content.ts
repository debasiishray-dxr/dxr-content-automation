import { z } from 'zod';
import type { MediaCategory } from './media';
import { PlatformSchema, type Platform } from './platforms';

export const CONTENT_STATUSES = ['IDEA', 'DRAFT', 'IN_REVIEW', 'READY'] as const;
export type ContentStatus = (typeof CONTENT_STATUSES)[number];
export const ContentStatusSchema = z.enum(CONTENT_STATUSES);

export const VARIANT_APPROVAL_STATUSES = ['UNAPPROVED', 'APPROVED', 'REVOKED'] as const;
export type VariantApprovalStatus = (typeof VARIANT_APPROVAL_STATUSES)[number];
export const VariantApprovalStatusSchema = z.enum(VARIANT_APPROVAL_STATUSES);

export interface PlatformContentRule {
  platform: Platform;
  label: string;
  titleSupported: boolean;
  titleLabel: string;
  titleMaxLength: number;
  captionLabel: string;
  captionMaxLength: number;
  recommendedCaptionLength: number;
  maxAttachments: number;
  maxVideos: number;
  allowedMediaCategories: readonly MediaCategory[];
  aspectHint: string;
  guidance: string;
}

export const PLATFORM_CONTENT_RULES: Readonly<Record<Platform, PlatformContentRule>> = {
  INSTAGRAM: {
    platform: 'INSTAGRAM',
    label: 'Instagram',
    titleSupported: false,
    titleLabel: 'Internal Post Title',
    titleMaxLength: 0,
    captionLabel: 'Caption & Hashtags',
    captionMaxLength: 2200,
    recommendedCaptionLength: 125,
    maxAttachments: 10,
    maxVideos: 10,
    allowedMediaCategories: ['IMAGE', 'VIDEO'],
    aspectHint: '4:5 Portrait, 1:1 Square, or 9:16 Reel',
    guidance:
      'Up to 2,200 characters. Up to 10 image/video carousel attachments. Audio-only files are not supported.',
  },
  FACEBOOK: {
    platform: 'FACEBOOK',
    label: 'Facebook',
    titleSupported: false,
    titleLabel: 'Internal Post Title',
    titleMaxLength: 0,
    captionLabel: 'Page Post Copy',
    captionMaxLength: 63206,
    recommendedCaptionLength: 500,
    maxAttachments: 10,
    maxVideos: 10,
    allowedMediaCategories: ['IMAGE', 'VIDEO'],
    aspectHint: '1:1 Square, 4:5 Portrait, or 16:9 Landscape',
    guidance:
      'Up to 63,206 characters (short openers perform best). Up to 10 image/video attachments.',
  },
  YOUTUBE: {
    platform: 'YOUTUBE',
    label: 'YouTube',
    titleSupported: true,
    titleLabel: 'Video Title',
    titleMaxLength: 100,
    captionLabel: 'Video Description',
    captionMaxLength: 5000,
    recommendedCaptionLength: 1500,
    maxAttachments: 2,
    maxVideos: 1,
    allowedMediaCategories: ['VIDEO', 'IMAGE'],
    aspectHint: '16:9 Video or 9:16 Short (+ optional thumbnail)',
    guidance:
      'Title up to 100 characters; description up to 5,000 characters. Attach at most 1 video and optionally 1 thumbnail image.',
  },
  WHATSAPP_CHANNEL: {
    platform: 'WHATSAPP_CHANNEL',
    label: 'WhatsApp Channel',
    titleSupported: false,
    titleLabel: 'Internal Post Title',
    titleMaxLength: 0,
    captionLabel: 'Broadcast Message',
    captionMaxLength: 1024,
    recommendedCaptionLength: 400,
    maxAttachments: 1,
    maxVideos: 1,
    allowedMediaCategories: ['IMAGE', 'VIDEO', 'AUDIO'],
    aspectHint: 'Single Image, Video, Audio, or Text Broadcast',
    guidance:
      'Up to 1,024 characters for concise broadcast updates. Supports up to 1 image, video, or audio attachment.',
  },
};

export const CONTENT_SORT_FIELDS = ['updatedAt', 'createdAt', 'title'] as const;
export type ContentSortField = (typeof CONTENT_SORT_FIELDS)[number];

export const CONTENT_SORT_DIRS = ['asc', 'desc'] as const;
export type ContentSortDir = (typeof CONTENT_SORT_DIRS)[number];

export const ContentQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(60).default(20),
  search: z
    .string()
    .trim()
    .max(120)
    .optional()
    .transform((value) => (value ? value : undefined)),
  status: ContentStatusSchema.optional(),
  platform: PlatformSchema.optional(),
  sortBy: z.enum(CONTENT_SORT_FIELDS).default('updatedAt'),
  sortDir: z.enum(CONTENT_SORT_DIRS).default('desc'),
});
export type ContentQueryInput = z.infer<typeof ContentQuerySchema>;

const MediaIdListSchema = z
  .array(z.string().uuid('Media asset ID must be a valid UUID.'))
  .max(20, 'Maximum 20 media attachments allowed.')
  .refine((ids) => new Set(ids).size === ids.length, {
    message: 'Duplicate media asset IDs are not allowed in the same attachment list.',
  });

export const VariantDraftInputSchema = z
  .object({
    platform: PlatformSchema,
    title: z
      .union([z.string().max(200), z.null()])
      .optional()
      .transform((value) => (value === undefined ? undefined : value === '' ? null : value)),
    caption: z.string().max(65000).default(''),
    mediaAssetIds: MediaIdListSchema.default([]),
  })
  .strict()
  .superRefine((val, ctx) => {
    const rule = PLATFORM_CONTENT_RULES[val.platform];
    if (
      rule.titleSupported &&
      typeof val.title === 'string' &&
      val.title.length > rule.titleMaxLength
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['title'],
        message: `${rule.label} title cannot exceed ${rule.titleMaxLength} characters (got ${val.title.length}).`,
      });
    }
    if (val.caption.length > rule.captionMaxLength) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['caption'],
        message: `${rule.label} ${rule.captionLabel.toLowerCase()} cannot exceed ${rule.captionMaxLength.toLocaleString()} characters (got ${val.caption.length.toLocaleString()}).`,
      });
    }
    if (val.mediaAssetIds.length > rule.maxAttachments) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['mediaAssetIds'],
        message: `${rule.label} allows at most ${rule.maxAttachments} media attachment${rule.maxAttachments === 1 ? '' : 's'}.`,
      });
    }
  });

export type VariantDraftInput = z.infer<typeof VariantDraftInputSchema>;

export const CreateContentPostSchema = z
  .object({
    title: z.string().trim().min(1, 'Post title is required.').max(200),
    masterCaption: z.string().max(65000).default(''),
    status: ContentStatusSchema.default('DRAFT'),
    platforms: z
      .array(PlatformSchema)
      .max(4)
      .refine((items) => new Set(items).size === items.length, {
        message: 'Each platform may only be selected once.',
      })
      .default([]),
    mediaAssetIds: MediaIdListSchema.default([]),
    variants: z.array(VariantDraftInputSchema).max(4).optional(),
    changeSummary: z.string().trim().max(240).optional(),
  })
  .strict();

export type CreateContentPostInput = z.infer<typeof CreateContentPostSchema>;

export const UpdateContentPostSchema = z
  .object({
    title: z.string().trim().min(1, 'Post title cannot be empty.').max(200).optional(),
    masterCaption: z.string().max(65000).optional(),
    status: ContentStatusSchema.optional(),
    platforms: z
      .array(PlatformSchema)
      .max(4)
      .refine((items) => new Set(items).size === items.length, {
        message: 'Each platform may only be selected once.',
      })
      .optional(),
    mediaAssetIds: MediaIdListSchema.optional(),
    changeSummary: z.string().trim().max(240).optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Provide at least one field to update.',
  });

export type UpdateContentPostInput = z.infer<typeof UpdateContentPostSchema>;

export const UpsertContentVariantSchema = z
  .object({
    title: z
      .union([z.string().max(200), z.null()])
      .optional()
      .transform((value) => (value === undefined ? undefined : value === '' ? null : value)),
    caption: z.string().max(65000),
    mediaAssetIds: MediaIdListSchema,
    changeSummary: z.string().trim().max(240).optional(),
  })
  .strict();

export type UpsertContentVariantInput = z.infer<typeof UpsertContentVariantSchema>;

export const AttachMediaSchema = z
  .object({
    mediaAssetId: z.string().uuid('Media asset ID must be a valid UUID.'),
    platform: PlatformSchema.optional(),
    altText: z
      .union([z.string().trim().max(300), z.null()])
      .optional()
      .transform((value) => (value === '' ? null : value)),
  })
  .strict();

export type AttachMediaInput = z.infer<typeof AttachMediaSchema>;

export const ApproveVariantSchema = z
  .object({
    revisionNumber: z.number().int().min(1, 'Revision number must be at least 1.'),
    note: z
      .union([z.string().trim().max(500), z.null()])
      .optional()
      .transform((value) => (value === '' ? null : value)),
  })
  .strict();

export type ApproveVariantInput = z.infer<typeof ApproveVariantSchema>;

export const RevokeVariantApprovalSchema = z
  .object({
    note: z
      .union([z.string().trim().max(500), z.null()])
      .optional()
      .transform((value) => (value === '' ? null : value)),
  })
  .strict();

export type RevokeVariantApprovalInput = z.infer<typeof RevokeVariantApprovalSchema>;

export interface VariantValidationIssue {
  field: 'title' | 'caption' | 'mediaAssetIds';
  message: string;
}

/**
 * Validates a platform variant's title, caption, and attached media categories/counts
 * without ever silently truncating text.
 */
export function validateVariantContent(
  platform: Platform,
  input: {
    title: string | null | undefined;
    caption: string;
    mediaCategories: readonly MediaCategory[];
  },
): VariantValidationIssue[] {
  const rule = PLATFORM_CONTENT_RULES[platform];
  const issues: VariantValidationIssue[] = [];

  if (rule.titleSupported && input.title && input.title.length > rule.titleMaxLength) {
    issues.push({
      field: 'title',
      message: `${rule.label} title cannot exceed ${rule.titleMaxLength} characters (got ${input.title.length}).`,
    });
  }

  if (input.caption.length > rule.captionMaxLength) {
    issues.push({
      field: 'caption',
      message: `${rule.label} ${rule.captionLabel.toLowerCase()} cannot exceed ${rule.captionMaxLength.toLocaleString()} characters (got ${input.caption.length.toLocaleString()}).`,
    });
  }

  if (input.mediaCategories.length > rule.maxAttachments) {
    issues.push({
      field: 'mediaAssetIds',
      message: `${rule.label} allows at most ${rule.maxAttachments} media attachment${rule.maxAttachments === 1 ? '' : 's'} (got ${input.mediaCategories.length}).`,
    });
  }

  let videoCount = 0;
  for (const cat of input.mediaCategories) {
    if (!rule.allowedMediaCategories.includes(cat)) {
      issues.push({
        field: 'mediaAssetIds',
        message: `${rule.label} does not support ${cat.toLowerCase()} attachments. Allowed: ${rule.allowedMediaCategories.join(', ')}.`,
      });
    }
    if (cat === 'VIDEO') videoCount += 1;
  }

  if (videoCount > rule.maxVideos) {
    issues.push({
      field: 'mediaAssetIds',
      message: `${rule.label} allows at most ${rule.maxVideos} video attachment${rule.maxVideos === 1 ? '' : 's'} (got ${videoCount}).`,
    });
  }

  return issues;
}
