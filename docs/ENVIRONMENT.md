# Environment Configuration

Copy `.env.example` to `.env` at the repository root (the NestJS API reads `.env` and `../../.env`, and `prisma.config.ts` loads `.env` via `dotenv/config`). Never commit `.env` files.

## Secret Generation

Generate a 256-bit base64 master key for `TOKEN_ENCRYPTION_KEY`:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

## Variables Reference

| Variable                       | Scope        | Default                                   | Notes                                                                                                          |
| ------------------------------ | ------------ | ----------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| `POSTGRES_USER`                | Docker       | `dxr_app`                                 | PostgreSQL username for Compose                                                                                |
| `POSTGRES_PASSWORD`            | Docker       | `dxr_local_dev_password` (local dev only) | **Must** be overridden with a strong unique password outside local development                                 |
| `POSTGRES_DB`                  | Docker       | `dxr_socialflow`                          | Database name                                                                                                  |
| `POSTGRES_PORT`                | Docker       | `5432`                                    | Host port mapping                                                                                              |
| `NODE_ENV`                     | API / Web    | `development`                             | `development`, `test`, or `production`                                                                         |
| `PORT`                         | API          | `4000`                                    | NestJS listen port                                                                                             |
| `API_PREFIX`                   | API          | `api/v1`                                  | Global REST prefix                                                                                             |
| `DATABASE_URL`                 | API / Prisma | **required**                              | Full PostgreSQL URI read by Prisma 7 & API                                                                     |
| `CORS_ORIGIN`                  | API          | `http://localhost:3000`                   | Comma-separated exact browser origins used by both CORS and CSRF `Origin`/`Referer` validation                 |
| `TRUST_PROXY`                  | API          | `false`                                   | Enable **only** behind a trusted reverse proxy (e.g. nginx, Caddy, cloud LB) that overwrites `X-Forwarded-For` |
| `SESSION_COOKIE_NAME`          | API          | `dxr_sf_session`                          | Opaque session cookie name                                                                                     |
| `SESSION_TTL_HOURS`            | API          | `24`                                      | Session lifetime (1–720 hours)                                                                                 |
| `COOKIE_SECURE`                | API          | `true` in prod, `false` otherwise         | Must be `true` when serving over HTTPS                                                                         |
| `COOKIE_SAME_SITE`             | API          | `lax`                                     | `strict`, `lax`, or `none` (`none` requires `COOKIE_SECURE=true`)                                              |
| `LOGIN_THROTTLE_TTL_MS`        | API          | `60000`                                   | Window for login rate limiter                                                                                  |
| `LOGIN_THROTTLE_LIMIT`         | API          | `5`                                       | Max login attempts per IP per window                                                                           |
| `TOKEN_ENCRYPTION_KEY`         | API          | **required in prod**                      | 32-byte base64 AES-256-GCM master key (API refuses to start in production if empty or wrong length)            |
| `TOKEN_ENCRYPTION_KEY_VERSION` | API          | `v1`                                      | Key version label embedded in envelopes and AAD                                                                |
| `ENABLE_SWAGGER`               | API          | `true` outside prod                       | Serves `/api/docs` when `true`                                                                                 |
| `ADMIN_EMAIL`                  | Seed         | `admin@dxr.local`                         | Initial DXR admin email                                                                                        |
| `ADMIN_DISPLAY_NAME`           | Seed         | `DXR Administrator`                       | Initial DXR admin display name                                                                                 |
| `ADMIN_PASSWORD`               | Seed         | —                                         | Min 12 chars. Required only when creating the admin user during `pnpm db:seed`. No default password exists.    |
| `API_INTERNAL_URL`             | Web          | `http://localhost:4000`                   | Runtime target used by `/api/v1/[...path]` proxy (must stay on the trusted internal network)                   |
| `NEXT_PUBLIC_API_DOCS_URL`     | Web          | —                                         | Optional link displayed on the Settings page                                                                   |

## Startup Validation

The NestJS API validates all variables at startup using Zod (`apps/api/src/config/env.ts`) and refuses to start if:

- `DATABASE_URL` is missing.
- `NODE_ENV=production` without `TOKEN_ENCRYPTION_KEY`.
- `TOKEN_ENCRYPTION_KEY` does not decode to exactly 32 bytes.
- `COOKIE_SAME_SITE=none` while `COOKIE_SECURE=false`.
