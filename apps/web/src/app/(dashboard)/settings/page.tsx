'use client';

import type { HealthResponse } from '@dxr/shared';
import { ExternalLink, LogOut, ShieldCheck } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { PageHeader } from '@/components/page-header';
import { ThemeToggle } from '@/components/theme-toggle';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { formatDateTime } from '@/lib/utils';

type HealthState = 'loading' | 'ready' | 'error';

export default function SettingsPage() {
  const { auth, logout } = useAuth();
  const router = useRouter();
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [healthState, setHealthState] = useState<HealthState>('loading');

  useEffect(() => {
    let active = true;
    api
      .health()
      .then((res) => {
        if (!active) return;
        setHealth(res);
        setHealthState('ready');
      })
      .catch(() => {
        if (!active) return;
        setHealth(null);
        setHealthState('error');
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleSignOut() {
    await logout();
    router.replace('/login');
  }

  const docsUrl = process.env.NEXT_PUBLIC_API_DOCS_URL;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings"
        description="Appearance, active administrator session, and security controls."
      />

      <section className="surface-card space-y-4 rounded-2xl p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-[var(--text-primary)]">Appearance</h2>
            <p className="text-sm text-[var(--text-secondary)]">
              Choose between light, dark, or system color themes.
            </p>
          </div>
          <ThemeToggle />
        </div>
      </section>

      <section className="surface-card space-y-4 rounded-2xl p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              Administrator Session
            </h2>
            <p className="text-sm text-[var(--text-secondary)]">
              Authenticated via an opaque SHA-256-hashed HttpOnly session cookie.
            </p>
          </div>
          <Badge tone="success">Active</Badge>
        </div>

        <dl className="grid gap-4 border-t border-[var(--border-subtle)] pt-4 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-xs text-[var(--text-muted)]">Administrator</dt>
            <dd className="mt-1 font-medium text-[var(--text-primary)]">
              {auth?.user.displayName} ({auth?.user.email})
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[var(--text-muted)]">Session Expires</dt>
            <dd className="mt-1 font-mono text-xs text-[var(--text-primary)]">
              {formatDateTime(auth?.session.expiresAt)}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[var(--text-muted)]">Last Login</dt>
            <dd className="mt-1 font-mono text-xs text-[var(--text-primary)]">
              {formatDateTime(auth?.user.lastLoginAt)}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[var(--text-muted)]">API & Database</dt>
            <dd className="mt-1 font-medium text-[var(--text-primary)]">
              {healthState === 'loading'
                ? 'Checking…'
                : healthState === 'error'
                  ? 'Unavailable (API unreachable or degraded)'
                  : health
                    ? `${health.status.toUpperCase()} · DB ${health.database}`
                    : 'Unavailable'}
            </dd>
          </div>
        </dl>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)] pt-4">
          {docsUrl ? (
            <a
              href={docsUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--accent)] hover:underline"
            >
              OpenAPI documentation
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          ) : (
            <span />
          )}

          <Button variant="danger" size="sm" onClick={handleSignOut}>
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            Sign out
          </Button>
        </div>
      </section>

      <section className="surface-card space-y-4 rounded-2xl p-6">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            Security Posture (Phase 1.1)
          </h2>
        </div>
        <ul className="grid gap-2 text-sm text-[var(--text-secondary)] sm:grid-cols-2">
          <li>• Single-administrator access (no public signup)</li>
          <li>• Argon2id password hashing (64 MiB, 3 iterations)</li>
          <li>• SHA-256 hashed session tokens in PostgreSQL</li>
          <li>• HttpOnly + SameSite cookie & Origin CSRF check</li>
          <li>• Rate limiting on login endpoint</li>
          <li>• AES-256-GCM token vault ready for Phase 2</li>
        </ul>
      </section>
    </div>
  );
}
