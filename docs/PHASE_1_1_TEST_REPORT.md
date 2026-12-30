# DXR SocialFlow AI — Phase 1.1 Test Report

**Execution date:** 2026-12-30  
**Branch:** `feature/phase-1.1-stabilization`  
**Environment:** Linux VM, Node.js `v22.23.5`, pnpm `12.21.0`, Docker `29.10.0`, PostgreSQL `16-alpine`

## Automated Check Summary

| Check                        | Command                                         | Result     | Details                                                                                                     |
| ---------------------------- | ----------------------------------------------- | ---------- | ----------------------------------------------------------------------------------------------------------- |
| Formatting                   | `pnpm format:check`                             | **Passed** | All matched files follow Prettier rules                                                                     |
| Lint                         | `pnpm lint`                                     | **Passed** | ESLint 9 across monorepo, 0 errors, 0 warnings                                                              |
| Prisma validate & generate   | `pnpm prisma:validate` / `pnpm prisma:generate` | **Passed** | Prisma `7.10.1` (`prisma.config.ts`, `prisma-client` CJS)                                                   |
| TypeScript check             | `pnpm typecheck`                                | **Passed** | `@dxr/shared`, `@dxr/api`, `@dxr/web`                                                                       |
| Unit tests (`@dxr/shared`)   | `pnpm test`                                     | **Passed** | 1 file, 4/4 tests (`schemas.spec.ts`)                                                                       |
| Unit tests (`@dxr/web`)      | `pnpm test`                                     | **Passed** | 2 files, 5/5 tests (`utils.test.ts`, `proxy-utils.test.ts`)                                                 |
| Unit tests (`@dxr/api`)      | `pnpm test`                                     | **Passed** | 6 files, 17/17 tests (`env`, `crypto`, `password`, `origin-check`, `exception-filter`, `health.controller`) |
| PostgreSQL integration tests | `pnpm test:integration`                         | **Passed** | 1 file, 7/7 tests against live PostgreSQL 16                                                                |
| Production builds            | `pnpm build`                                    | **Passed** | `@dxr/shared`, `@dxr/api`, `@dxr/web` (Next.js `16.5.3` Turbopack standalone)                               |
| Prod dependency audit        | `pnpm audit --prod`                             | **Passed** | `0` known vulnerabilities (after upgrading `zod` to `4.6.7`)                                                |
| Secret pattern scan          | `git grep`                                      | **Passed** | `0` hardcoded secrets found; only `.env.example` on disk                                                    |

## Integration Test Coverage (`apps/api/test/integration/api.integration.spec.ts`)

1. `GET /api/v1/health` returns `200`, `status: "ok"`, `database: "connected"`, `x-content-type-options: nosniff`, and omits `x-powered-by`.
2. Malformed JSON request body returns HTTP `400 Bad Request` (not `500`).
3. Cross-origin `POST /api/v1/auth/login` with disallowed `Origin` header returns HTTP `403 Forbidden`.
4. Unauthenticated access to `/auth/me`, `GET /brand`, `PATCH /brand`, `/accounts`, and `/audit` returns HTTP `401 Unauthorized`.
5. Unknown email, wrong password, and inactive account logins return HTTP `401` and persist `AUTH_LOGIN_FAILED` entries in `audit_logs`.
6. Valid login issues `HttpOnly` + `SameSite=Lax` cookie, stores only SHA-256 hash in PostgreSQL `sessions`, validates `PATCH /brand` (empty body, invalid IANA timezone, `javascript:` URL all return `400`), returns exactly 4 `NOT_CONNECTED` platforms on `GET /accounts` with no encrypted token fields, rejects expired sessions (`401`), verifies PostgreSQL unique constraints (`social_connections.platform`, `brand_profiles.singleton_key`, `users.email`), **persists session/brand/audit data across NestJS application restart**, filters `/audit` by `action` and `status`, and revokes session on `POST /auth/logout` (subsequent `/auth/me` returns `401`).
7. Login rate limiting returns HTTP `429 Too Many Requests` when exceeding configured `LOGIN_THROTTLE_LIMIT`.

## Live Database & Restart Verification

- `prisma migrate deploy` applied `20261230122223_init` cleanly against PostgreSQL 16.
- `pnpm db:seed` executed twice consecutively: run 1 provisioned the test admin account, run 2 preserved existing credentials and kept 1 `BrandProfile` + 4 `SocialConnection` rows idempotently.

## Live Browser End-to-End Verification

Executed against the compiled NestJS API (`http://localhost:4000`) and production Next.js server (`http://localhost:3000`) backed by PostgreSQL 16, using a throwaway test account created solely for verification and destroyed afterward:

| Step | Flow                                                                                                                                       | Result                                                                               |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------ |
| 1    | Unauthenticated `/` redirects to `/login`; clean UI, no signup link                                                                        | **Passed**                                                                           |
| 2    | Invalid credentials stay on `/login`, return `401`, display error alert                                                                    | **Passed**                                                                           |
| 3    | Valid login redirects to Overview (`/`)                                                                                                    | **Passed**                                                                           |
| 4    | Overview shows Operational / PostgreSQL OK, `0 / 4 connected`, exactly 4 `Not Connected` cards with disabled Connect buttons (no TikTok/X) | **Passed**                                                                           |
| 5    | Connected Accounts (`/accounts`) shows Phase 1 OAuth exclusion notice and detailed `Not Connected` cards                                   | **Passed**                                                                           |
| 6    | Brand Profile (`/brand`) rejects invalid hex (`#123`), saves Tagline/Timezone/Color, and persists across full page reload                  | **Passed**                                                                           |
| 7    | Activity Log (`/audit`) displays real events, filters by `Brand Profile Updated`, accurate non-overstated copy                             | **Passed**                                                                           |
| 8    | Settings (`/settings`) shows active session and `OK · DB connected`; Dark and Light theme toggles work cleanly                             | **Passed**                                                                           |
| 9    | Mobile viewport (`390x844`): no horizontal overflow on Overview or Brand Profile; hamburger menu opens and closes cleanly                  | **Passed**                                                                           |
| 10   | Sign out redirects to `/login`; revisiting `/` redirects back to `/login`                                                                  | **Passed**                                                                           |
| 11   | Console check: zero JS runtime errors or hydration warnings                                                                                | **Passed** (minor `favicon.ico` 404 found and fixed via `apps/web/src/app/icon.svg`) |

### Minor Defects Found During Browser Verification (Fixed in Same Branch)

- Missing `favicon.ico` (`404`) → Added `apps/web/src/app/icon.svg`.
- Brand Profile save/error feedback only appeared at top of page → Added inline feedback adjacent to the Save button.
- Audit pagination grammar printed `"1 total events"` → Fixed singular/plural formatting.

## Items Not Verified in This Run

- **Full Docker image builds:** `apps/api/Dockerfile` and `apps/web/Dockerfile` were not built via `docker build` during this run.
- **Playwright/Cypress automated browser test suite:** Live verification was executed interactively via the browser verifier rather than committed as a headless CI Playwright spec.
- **HTTPS `COOKIE_SECURE=true` end-to-end:** Local browser verification ran over plain `http://localhost:3000` with `COOKIE_SECURE=false`; production TLS cookie behavior should be smoke-tested after deploying behind HTTPS.
- **Raw network waterfall inspection:** Browser verification inspected HUD console errors (not full HAR capture).
- **Transitive dev dependency advisories:** `effect` (`prisma` CLI), `mysql2` (`prisma` CLI, unused), and `minimatch` (`typescript-eslint`) remain open as documented in [PHASE_1_1_AUDIT.md](PHASE_1_1_AUDIT.md).
