import { z } from 'zod';
import { AuditStatusSchema } from './platforms';

export const LoginSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, 'Email is required.')
    .email('Enter a valid email address.')
    .max(254)
    .transform((value) => value.toLowerCase()),
  password: z.string().min(1, 'Password is required.').max(256),
});

export type LoginInput = z.infer<typeof LoginSchema>;

const OptionalHttpsOrHttpUrlSchema = z
  .union([
    z
      .string()
      .trim()
      .max(500)
      .url('Enter a valid URL starting with http:// or https://.')
      .refine((url) => url.startsWith('https://') || url.startsWith('http://'), {
        message: 'URL must use http:// or https://.',
      }),
    z.literal(''),
    z.null(),
  ])
  .transform((value) => (value === '' ? null : value));

const OptionalTextSchema = (maxLength: number) =>
  z
    .union([z.string().trim().max(maxLength), z.null()])
    .transform((value) => (value === '' ? null : value));

export function isValidIanaTimezone(timeZone: string): boolean {
  try {
    Intl.DateTimeFormat(undefined, { timeZone });
    return true;
  } catch {
    return false;
  }
}

export const TimezoneSchema = z
  .string()
  .trim()
  .min(1, 'Timezone is required.')
  .max(64)
  .refine(isValidIanaTimezone, {
    message: 'Enter a valid IANA timezone (e.g. UTC, Asia/Kolkata, America/New_York).',
  });

export const BrandColorsSchema = z
  .object({
    primary: z
      .string()
      .regex(/^#[0-9a-fA-F]{6}$/, 'Use a 6-digit hex color (e.g. #0F766E).')
      .optional(),
    secondary: z
      .string()
      .regex(/^#[0-9a-fA-F]{6}$/, 'Use a 6-digit hex color (e.g. #1E293B).')
      .optional(),
    accent: z
      .string()
      .regex(/^#[0-9a-fA-F]{6}$/, 'Use a 6-digit hex color (e.g. #10B981).')
      .optional(),
  })
  .strict();

export type BrandColors = z.infer<typeof BrandColorsSchema>;

export const UpdateBrandProfileSchema = z
  .object({
    brandName: z.string().trim().min(1, 'Brand name is required.').max(120).optional(),
    tagline: OptionalTextSchema(200).optional(),
    description: OptionalTextSchema(2000).optional(),
    primaryWebsiteUrl: OptionalHttpsOrHttpUrlSchema.optional(),
    defaultTone: OptionalTextSchema(120).optional(),
    primaryLanguage: z.string().trim().min(2).max(20).optional(),
    timezone: TimezoneSchema.optional(),
    contentGuidelines: OptionalTextSchema(4000).optional(),
    brandColors: z.union([BrandColorsSchema, z.null()]).optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Provide at least one field to update.',
  });

export type UpdateBrandProfileInput = z.infer<typeof UpdateBrandProfileSchema>;

export const AUDIT_ACTIONS = [
  'AUTH_LOGIN_SUCCESS',
  'AUTH_LOGIN_FAILED',
  'AUTH_LOGOUT',
  'BRAND_PROFILE_UPDATED',
  'MEDIA_UPLOADED',
  'MEDIA_UPLOAD_FAILED',
  'MEDIA_DELETED',
  'CONTENT_CREATED',
  'CONTENT_UPDATED',
  'CONTENT_DELETED',
  'CONTENT_DUPLICATED',
  'CONTENT_REVISION_RESTORED',
  'CONTENT_VARIANT_UPDATED',
  'CONTENT_VARIANT_DELETED',
  'CONTENT_VARIANT_REVISION_RESTORED',
  'CONTENT_VARIANT_APPROVED',
  'CONTENT_VARIANT_APPROVAL_INVALIDATED',
  'CONTENT_VARIANT_REVOKED',
  'SYSTEM_ADMIN_SEEDED',
] as const;

export const AuditQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  action: z
    .string()
    .trim()
    .max(80)
    .optional()
    .transform((value) => (value ? value : undefined)),
  status: AuditStatusSchema.optional(),
});

export type AuditQueryInput = z.infer<typeof AuditQuerySchema>;
