# Security Design — DXR SocialFlow AI

## Authentication & Sessions

- **Password hashing:** Argon2id (`memoryCost: 65536` KiB, `timeCost: 3`, `parallelism: 1`). Plaintext passwords are never stored, logged, or returned.
- **Timing-attack mitigation:** Login executes an Argon2id verification against a dummy hash when an email does not exist or the account is inactive, keeping failure timing comparable.
- **Opaque session tokens:** 32 random bytes from `node:crypto.randomBytes` encoded as base64url. Only the **SHA-256 hex digest** is persisted in `sessions.token_hash`.
- **Cookie flags:** `HttpOnly`, `SameSite=Lax` (configurable to `Strict`), `Path=/`, and `Secure` (`true` by default in production).
- **Revocation:** Logout sets `sessions.revoked_at`, immediately invalidating the cookie server-side. Expired sessions are pruned opportunistically on login.
- **Rate limiting:** `@nestjs/throttler` enforces a global limit (120 req/min/IP) and a strict limit on `POST /api/v1/auth/login` (default 5 req/min/IP).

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

## HTTP Hardening

- **API:** `helmet()`, `x-powered-by` disabled, strict `CORS_ORIGIN`, `ZodValidationPipe` on every input, `GlobalExceptionFilter` preventing stack-trace leakage.
- **Web:** `poweredByHeader: false`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` disabling camera/microphone/geolocation.
- **Containers:** Both API and Web Dockerfiles run as non-root users (`nestjs`, `nextjs`).
- **CI:** GitHub Actions uses `permissions: contents: read` and ephemeral CI credentials.

## Known Phase 1 Security Considerations

- **In-memory throttling:** `@nestjs/throttler` uses in-memory storage in Phase 1 (appropriate for single-instance deployment). Multi-replica deployments in later phases should back throttling with shared storage.
- **CSRF defense:** Same-origin proxying + `SameSite=Lax`/`Strict` cookies protect against standard cross-site POSTs. In Phase 2, add explicit CSRF tokens or `Origin` header verification if `SameSite=None` is ever required.
- **MFA / password rotation:** Not part of Phase 1; recommended before exposing the dashboard publicly on the internet.
- **HTTPS termination:** Terminate TLS at a reverse proxy (nginx/Caddy/cloud LB) and set `TRUST_PROXY=true` and `COOKIE_SECURE=true`.
