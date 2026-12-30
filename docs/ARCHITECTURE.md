# Architecture — DXR SocialFlow AI (Phase 1)

## Overview

DXR SocialFlow AI is a private, single-administrator social-media content management and automation platform built as a TypeScript monorepo using `pnpm` workspaces.

**Supported platforms (exact scope):**

- `INSTAGRAM`
- `FACEBOOK`
- `YOUTUBE`
- `WHATSAPP_CHANNEL`

TikTok and X are explicitly excluded.

**Single-administrator model:**

- One administrator identity (DXR only).
- No public registration endpoint or UI.
- No multi-tenant tables or tenant isolation layer.
- `SocialConnection.platform` carries a `UNIQUE` constraint to guarantee at most one authorized account per supported platform.
- `BrandProfile.singletonKey` carries a `UNIQUE` constraint (`"default"`) to guarantee a single brand profile.

## Monorepo Layout

```text
apps/
  api/          NestJS 11 REST API + Prisma 7 + PostgreSQL
  web/          Next.js 16 App Router + React 19 + Tailwind CSS 4
packages/
  shared/       Shared Platform enum constants, Zod schemas, DTO types
infra/
  docker/       Docker Compose (PostgreSQL 16 + optional full-stack profile)
docs/           Architecture, environment, and security documentation
.github/
  workflows/    GitHub Actions CI pipeline
```

## Request & Authentication Flow

```text
Browser ──(same-origin HTTPS/HTTP)──▶ Next.js Web (:3000)
                                        │
                                        ├─ App Router pages (/login, /, /brand, /accounts, /audit, /settings)
                                        └─ Runtime Route Handler Proxy (/api/v1/[...path])
                                                │ (forwards HttpOnly cookie, Set-Cookie, X-Forwarded-For)
                                                ▼
                                         NestJS REST API (:4000/api/v1)
                                                │
                                                ├─ ThrottlerGuard (strict limit on /auth/login)
                                                ├─ SessionGuard (SHA-256 hash lookup in PostgreSQL)
                                                ├─ ZodValidationPipe (shared schemas from @dxr/shared)
                                                ├─ GlobalExceptionFilter (structured error JSON)
                                                ▼
                                         Prisma 7 Client (@prisma/adapter-pg)
                                                │
                                                ▼
                                         PostgreSQL 16
```

### Why a Runtime Next.js Proxy Route?

Using `apps/web/src/app/api/v1/[...path]/route.ts` instead of build-time `rewrites()` means:

1. `API_INTERNAL_URL` is resolved at container runtime, so one Docker image works across environments.
2. Browser calls stay same-origin (`/api/v1/...`), making `HttpOnly` + `SameSite` cookies reliable without brittle cross-origin cookie workarounds.
3. Direct API calls and Swagger UI (`/api/docs`) continue to work via strict `CORS_ORIGIN`.

## Prisma 7 Design

This repository uses Prisma ORM 7 conventions:

- Datasource URL is configured in `apps/api/prisma.config.ts`, **not** inside `apps/api/prisma/schema.prisma`.
- The generator uses `provider = "prisma-client"` with explicit `output = "../src/generated/prisma"` and `moduleFormat = "cjs"` for clean NestJS CommonJS interoperability.
- Runtime queries use the mandatory `@prisma/adapter-pg` driver adapter (`PrismaPg`) instantiated inside `PrismaService`.

## API Endpoints (Phase 1)

| Method  | Path                  | Auth                  | Purpose                                                              |
| ------- | --------------------- | --------------------- | -------------------------------------------------------------------- |
| `GET`   | `/api/v1/health`      | Public                | API & PostgreSQL connectivity status                                 |
| `POST`  | `/api/v1/auth/login`  | Public (rate-limited) | Verify Argon2id password, create hashed session, set HttpOnly cookie |
| `POST`  | `/api/v1/auth/logout` | Cookie                | Revoke session row and clear cookie                                  |
| `GET`   | `/api/v1/auth/me`     | Required              | Current admin user & session expiry                                  |
| `GET`   | `/api/v1/brand`       | Required              | Retrieve singleton brand profile                                     |
| `PATCH` | `/api/v1/brand`       | Required              | Update singleton brand profile (audit-logged)                        |
| `GET`   | `/api/v1/accounts`    | Required              | Return the 4 platform slots (token fields never selected)            |
| `GET`   | `/api/v1/audit`       | Required              | Paginated, filterable activity log                                   |

OpenAPI/Swagger documentation is served at `/api/docs` when `ENABLE_SWAGGER=true` (enabled by default outside production).

## Explicitly Deferred to Later Phases

- Social OAuth flows & token refresh jobs
- Publishing / scheduling workers
- AI content generation
- Media uploads & FFmpeg processing
- Redis / BullMQ
- Social analytics integrations
