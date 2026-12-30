# DXR SocialFlow AI

Private, single-administrator social-media content management and automation platform for **DXR Studios**.

> **Phase 1 Status:** Repository foundation complete — TypeScript monorepo, PostgreSQL + Prisma 7 schema & migrations, secured NestJS REST API, responsive Next.js dashboard (dark/light themes), Docker setup, and GitHub Actions CI. OAuth connections, publishing, AI generation, media/FFmpeg pipelines, scheduling workers, Redis/BullMQ, and analytics are intentionally deferred to later phases.

## Supported Platforms

1. **Instagram** (`INSTAGRAM`)
2. **Facebook** (`FACEBOOK`)
3. **YouTube** (`YOUTUBE`)
4. **WhatsApp Channel** (`WHATSAPP_CHANNEL`)

TikTok and X are explicitly excluded. Each supported platform allows **at most one** authorized account.

## Repository Structure

```text
apps/
  api/          NestJS 11 REST API, Prisma 7, PostgreSQL, Swagger (/api/docs)
  web/          Next.js 16 App Router, React 19, Tailwind CSS 4 dashboard
packages/
  shared/       Shared Platform enum constants, Zod schemas, DTO types
infra/
  docker/       Docker Compose configuration (PostgreSQL 16 + optional full stack)
docs/
  ARCHITECTURE.md
  ENVIRONMENT.md
  SECURITY.md
.github/
  workflows/ci.yml
```

## Prerequisites

- **Node.js** `>= 22`
- **pnpm** `>= 10` (`corepack enable` recommended)
- **Docker** (for local PostgreSQL)

## Quick Start (Local Development)

1. **Install dependencies**

   ```bash
   pnpm install
   ```

2. **Configure environment**

   ```bash
   cp .env.example .env
   ```

   Generate a 256-bit `TOKEN_ENCRYPTION_KEY`:

   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
   ```

   Set `TOKEN_ENCRYPTION_KEY`, `POSTGRES_PASSWORD`, `DATABASE_URL`, and `ADMIN_PASSWORD` (minimum 12 characters) in `.env`.

3. **Start PostgreSQL**

   ```bash
   pnpm db:up
   ```

4. **Generate Prisma client, apply migrations, and seed**

   ```bash
   pnpm prisma:generate
   pnpm prisma:migrate:deploy
   pnpm db:seed
   ```

   The seed script is idempotent: it ensures the 4 `SocialConnection` platform rows (`NOT_CONNECTED`), the singleton `BrandProfile`, and creates the admin user using `ADMIN_EMAIL` / `ADMIN_PASSWORD` if it does not yet exist.

5. **Run API and Web apps**

   ```bash
   pnpm dev
   ```

   - Dashboard: http://localhost:3000
   - API: http://localhost:4000/api/v1/health
   - Swagger UI (when `ENABLE_SWAGGER=true`): http://localhost:4000/api/docs

## Running Quality Checks & Tests

```bash
pnpm format:check     # Prettier formatting check
pnpm lint             # ESLint across monorepo
pnpm prisma:validate  # Validate Prisma 7 schema
pnpm typecheck        # TypeScript check across all workspaces
pnpm test             # Unit tests (Vitest)
pnpm test:integration # API + PostgreSQL integration tests (requires running Postgres)
pnpm build            # Build shared, API, and Next.js web app
```

## Full-Stack Docker Compose (Optional)

```bash
docker compose -f infra/docker/docker-compose.yml --profile full up --build
```

Ensure `TOKEN_ENCRYPTION_KEY` is exported in your environment or `.env` file before starting the `api` service.

## Documentation

- [Architecture](docs/ARCHITECTURE.md)
- [Environment Configuration](docs/ENVIRONMENT.md)
- [Security Design](docs/SECURITY.md)
- [Phase 1.1 Audit Report](docs/PHASE_1_1_AUDIT.md)
- [Phase 1.1 Test Report](docs/PHASE_1_1_TEST_REPORT.md)
- [Media Storage Architecture](docs/MEDIA_STORAGE.md)
