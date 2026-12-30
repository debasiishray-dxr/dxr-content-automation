# Cloudflare Pages — Public Demo Preview

This guide deploys **DXR SocialFlow AI** as a static, browser-only **interactive demo preview** on Cloudflare Pages without modifying or removing the NestJS API or PostgreSQL backend.

## How Demo Mode Works

- Controlled strictly by `NEXT_PUBLIC_DEMO_MODE=true`.
- Normal production builds (`pnpm build`) leave `NEXT_PUBLIC_DEMO_MODE` unset/false: authentication, API proxy routes (`/api/v1/[...path]`), `output: 'standalone'`, and security headers remain unchanged.
- In demo builds (`pnpm build:demo`):
  - Authentication bypasses `/api/v1/auth/me` strictly inside `AuthProvider` and starts with a clearly labelled `DXR Demo Visitor` session.
  - All data is in-memory sample data (`apps/web/src/lib/demo-data.ts`) and resets on full page refresh.
  - Real file uploads, media deletion, OAuth/account connections, publishing, and AI generation are explicitly disabled.
  - Security headers are served from `apps/web/public/_headers`.
  - Dynamic draft URLs use `/drafts/edit?id=...` instead of `/drafts/[id]`.

## Cloudflare Pages Build Settings

| Setting                    | Value                                                                  |
| :------------------------- | :--------------------------------------------------------------------- |
| **Project name**           | `dxr-content-automation`                                               |
| **Production branch**      | `feature/phase-1-foundation` (or your chosen branch once merged)       |
| **Framework preset**       | `None` (custom command)                                                |
| **Root directory**         | `/` (repository root)                                                  |
| **Build command**          | `corepack enable && pnpm install --frozen-lockfile && pnpm build:demo` |
| **Build output directory** | `apps/web/out`                                                         |
| **Environment variable**   | `NODE_VERSION = 22`                                                    |
| **Environment variable**   | `NEXT_PUBLIC_DEMO_MODE = true`                                         |

## Manual GitHub Integration Steps

1. Sign in to the Cloudflare Dashboard → **Workers & Pages** → **Create** → **Pages** → **Connect to Git**.
2. Select repository **`debasiishray-dxr/dxr-content-automation`**.
3. Set the project name to **`dxr-content-automation`**.
4. Enter the exact build settings and environment variables from the table above.
5. Click **Save and Deploy**.
6. Once the build succeeds, Cloudflare Pages will publish at `https://dxr-content-automation.pages.dev/` and automatically deploy future pushes to the configured branch.
