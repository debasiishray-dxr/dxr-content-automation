# Security Design — DXR SocialFlow AI

## Authentication & Sessions

- **Password hashing:** Argon2id (`memoryCost: 65536` KiB, `timeCost: 3`, `parallelism: 1`). Plaintext passwords are never stored, logged, or returned.
- **Timing-attack mitigation:** Login executes an Argon2id verification against a dummy hash when an email does not exist or the account is inactive, keeping failure timing comparable.
- **Opaque session tokens:** 32 random bytes from `node:crypto.randomBytes` encoded as base64url. Only the **SHA-256 hex digest** is persisted in `sessions.token_hash`.
- **Cookie flags:** `HttpOnly`, `SameSite=Lax` (configurable to `Strict`), `Path=/`, and `Secure` (`true` by default in production).
- **Revocation & expiration:** Logout sets `sessions.revoked_at`, immediately invalidating the cookie server-side. `SessionGuard` rejects expired, revoked, or inactive-user sessions. Expired sessions are pruned opportunistically on login.
- **Rate limiting:** `@nestjs/throttler` enforces a global limit (120 req/min/IP) and a strict limit on `POST /api/v1/auth/login` (default 5 req/min/IP, returning HTTP `429`).

## CSRF & Cross-Origin Defense

- **Same-origin proxying:** Browser requests stay on `/api/v1/...` via the Next.js runtime proxy route handler, paired with `SameSite=Lax` (or `Strict`) `HttpOnly` cookies.
- **Origin/Referer verification:** `createOriginCheckMiddleware()` (`apps/api/src/common/origin-check.middleware.ts`) checks `Origin` (falling back to `Referer` origin when `Origin` is absent) on unsafe HTTP methods (`POST`, `PATCH`, `PUT`, `DELETE`) against the exact `CORS_ORIGIN` allowlist, rejecting mismatches with HTTP `403 Forbidden`. Non-browser API clients omitting both headers remain unaffected.
- **Proxy path traversal defense:** `buildProxyTargetUrl()` (`apps/web/src/lib/proxy-utils.ts`) rejects `.`, `..`, encoded slashes/dots, backslashes, and null bytes, and verifies the resolved upstream URL stays on `API_INTERNAL_URL`'s origin under `/api/v1/`.

## Encryption at Rest (Prepared for Phase 2)

Future OAuth access and refresh tokens stored in `social_connections` will be encrypted independently with **AES-256-GCM** using `TokenEncryptionService` (`apps/api/src/common/token-encryption.service.ts`).

Envelope format:

```text
<keyVersion>:<ivBase64>:<authTagBase64>:<ciphertextBase64>
```

- Unique 96-bit (12-byte) random IV per encryption call.
- 128-bit (16-byte) authentication tag.
- `keyVersion` is bound as Additional Authenticated Data (AAD) so ciphertext cannot be replayed across key versions.
- `GET /api/v1/accounts` uses an explicit Prisma `select` projection that never reads or returns encrypted token columns.

## HTTP Hardening & Error Handling

- **API:** `helmet()`, `x-powered-by` disabled, strict `CORS_ORIGIN`, `ZodValidationPipe` on every input, `GlobalExceptionFilter` mapping body-parser errors (`400`/`413`), stripping query strings from error paths, and withholding stack traces/internal DB errors.
- **Health endpoint:** `GET /api/v1/health` returns HTTP `503` when PostgreSQL is unreachable.
- **Web:** `poweredByHeader: false`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` disabling camera/microphone/geolocation.
- **Containers:** Both API and Web Dockerfiles run as non-root users (`nestjs`, `nextjs`).
- **CI:** GitHub Actions uses `permissions: contents: read` and ephemeral CI credentials.

## Dependency Vulnerability Status (Phase 1.1)

- **Production dependencies (`pnpm audit --prod`):** `0` known vulnerabilities after upgrading `zod` to `4.6.7` (`GHSA-mrhx-c7xc-m3w5`).
- **Direct dev testing dependencies:** Upgraded `vitest` to `5.1.2`, resolving `tinypool` and `@vitest/mocker` advisories.
- **Remaining transitive dev-only advisories:** `effect` (`prisma` CLI), `mysql2` (`prisma` CLI; unused because PostgreSQL is used), and `minimatch` (`typescript-eslint`). See [PHASE_1_1_AUDIT.md](PHASE_1_1_AUDIT.md) for full details.

## Known Security Considerations & Hardening Backlog

- **In-memory throttling:** Suitable for single-instance deployment. Multi-replica deployments must use a shared store.
- **Trusted proxy requirement:** Only set `TRUST_PROXY=true` when behind a reverse proxy that strictly overwrites `X-Forwarded-For`, otherwise clients could spoof rate-limit IPs.
- **Audit log immutability:** Enforce append-only permissions (`REVOKE UPDATE, DELETE ON audit_logs`) at the PostgreSQL role level in production.
- **MFA / password rotation:** Recommended before exposing the admin dashboard publicly.
- **HTTPS termination:** Terminate TLS at a reverse proxy (nginx/Caddy/cloud LB) and set `TRUST_PROXY=true` and `COOKIE_SECURE=true`.
