import { z } from 'zod';

const BooleanStringSchema = z
  .union([z.boolean(), z.enum(['true', 'false', '1', '0'])])
  .transform((value) => value === true || value === 'true' || value === '1');

export const EnvSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(4000),
    API_PREFIX: z.string().trim().min(1).default('api/v1'),
    DATABASE_URL: z.string().trim().min(1, 'DATABASE_URL is required'),
    CORS_ORIGIN: z.string().trim().default('http://localhost:3000'),
    TRUST_PROXY: BooleanStringSchema.default(false),
    SESSION_COOKIE_NAME: z
      .string()
      .trim()
      .min(1)
      .regex(/^[a-zA-Z0-9_-]+$/, 'Invalid cookie name')
      .default('dxr_sf_session'),
    SESSION_TTL_HOURS: z.coerce.number().int().min(1).max(720).default(24),
    COOKIE_SECURE: BooleanStringSchema.optional(),
    COOKIE_SAME_SITE: z.enum(['strict', 'lax', 'none']).default('lax'),
    LOGIN_THROTTLE_TTL_MS: z.coerce.number().int().min(1000).default(60000),
    LOGIN_THROTTLE_LIMIT: z.coerce.number().int().min(1).max(100).default(5),
    TOKEN_ENCRYPTION_KEY: z.string().trim().optional(),
    TOKEN_ENCRYPTION_KEY_VERSION: z.string().trim().min(1).max(32).default('v1'),
    MEDIA_STORAGE_DRIVER: z.enum(['local']).default('local'),
    MEDIA_STORAGE_DIR: z.string().trim().min(1).default('./var/media-storage'),
    ENABLE_SWAGGER: BooleanStringSchema.optional(),
  })
  .superRefine((env, ctx) => {
    if (env.NODE_ENV === 'production' && !env.TOKEN_ENCRYPTION_KEY) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['TOKEN_ENCRYPTION_KEY'],
        message: 'TOKEN_ENCRYPTION_KEY is required in production.',
      });
    }

    if (env.TOKEN_ENCRYPTION_KEY) {
      const decoded = Buffer.from(env.TOKEN_ENCRYPTION_KEY, 'base64');
      if (decoded.length !== 32) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['TOKEN_ENCRYPTION_KEY'],
          message: 'TOKEN_ENCRYPTION_KEY must decode from base64 to exactly 32 bytes (256 bits).',
        });
      }
    }

    const cookieSecure = env.COOKIE_SECURE ?? env.NODE_ENV === 'production';
    if (env.COOKIE_SAME_SITE === 'none' && !cookieSecure) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['COOKIE_SAME_SITE'],
        message: 'COOKIE_SAME_SITE=none requires COOKIE_SECURE=true.',
      });
    }
  });

export type AppEnv = Omit<z.infer<typeof EnvSchema>, 'COOKIE_SECURE' | 'ENABLE_SWAGGER'> & {
  COOKIE_SECURE: boolean;
  ENABLE_SWAGGER: boolean;
};

export function validateEnv(config: Record<string, unknown>): AppEnv {
  const parsed = EnvSchema.safeParse(config);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid environment configuration: ${details}`);
  }

  return {
    ...parsed.data,
    COOKIE_SECURE: parsed.data.COOKIE_SECURE ?? parsed.data.NODE_ENV === 'production',
    ENABLE_SWAGGER: parsed.data.ENABLE_SWAGGER ?? parsed.data.NODE_ENV !== 'production',
  };
}
