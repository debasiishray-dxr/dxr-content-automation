'use client';

import type {
  AccountsListResponse,
  AuditListResponse,
  BrandProfileDto,
  HealthResponse,
} from '@dxr/shared';
import { ArrowRight, CheckCircle2, Database, Palette, ShieldCheck } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { PageHeader } from '@/components/page-header';
import { PlatformCard } from '@/components/platform-card';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { api, ApiError } from '@/lib/api';
import { formatActionLabel, formatDateTime } from '@/lib/utils';

export default function OverviewPage() {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [accounts, setAccounts] = useState<AccountsListResponse | null>(null);
  const [brand, setBrand] = useState<BrandProfileDto | null>(null);
  const [audit, setAudit] = useState<AuditListResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [healthRes, accountsRes, brandRes, auditRes] = await Promise.all([
          api.health(),
          api.getAccounts(),
          api.getBrand(),
          api.getAudit({ page: 1, limit: 5 }),
        ]);
        if (!active) return;
        setHealth(healthRes);
        setAccounts(accountsRes);
        setBrand(brandRes);
        setAudit(auditRes);
      } catch (err) {
        if (!active) return;
        setError(err instanceof ApiError ? err.message : 'Failed to load workspace overview.');
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="space-y-8">
      <PageHeader
        title="Workspace Overview"
        description="System readiness, supported platforms, and recent administrative activity for DXR SocialFlow AI."
        actions={<Badge tone="accent">Phase 1 Foundation</Badge>}
      />

      {error && <Alert tone="danger">{error}</Alert>}

      {/* System readiness summary — real state only, no fabricated analytics */}
      <section aria-label="System status" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <div className="surface-card rounded-2xl p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium uppercase tracking-wider text-[var(--text-muted)]">
              API & Database
            </span>
            <Database className="h-4 w-4 text-[var(--text-muted)]" aria-hidden="true" />
          </div>
          <div className="mt-3 flex items-center gap-2">
            <span className="text-xl font-semibold text-[var(--text-primary)]">
              {loading ? 'Checking…' : health?.status === 'ok' ? 'Operational' : 'Degraded'}
            </span>
            {!loading && health && (
              <Badge tone={health.database === 'connected' ? 'success' : 'danger'}>
                {health.database === 'connected' ? 'PostgreSQL OK' : 'DB Offline'}
              </Badge>
            )}
          </div>
          <p className="mt-2 text-xs text-[var(--text-muted)]">
            {health ? `Checked ${formatDateTime(health.timestamp)}` : 'Live health endpoint'}
          </p>
        </div>

        <div className="surface-card rounded-2xl p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium uppercase tracking-wider text-[var(--text-muted)]">
              Supported Platforms
            </span>
            <ShieldCheck className="h-4 w-4 text-[var(--text-muted)]" aria-hidden="true" />
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-xl font-semibold text-[var(--text-primary)]">
              {loading
                ? '—'
                : `${accounts?.summary.connectedCount ?? 0} / ${accounts?.summary.totalPlatforms ?? 4}`}
            </span>
            <span className="text-sm text-[var(--text-muted)]">connected</span>
          </div>
          <p className="mt-2 text-xs text-[var(--text-muted)]">
            Instagram, Facebook, YouTube & WhatsApp Channel
          </p>
        </div>

        <div className="surface-card rounded-2xl p-5 sm:col-span-2 xl:col-span-1">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium uppercase tracking-wider text-[var(--text-muted)]">
              Active Brand Profile
            </span>
            <Palette className="h-4 w-4 text-[var(--text-muted)]" aria-hidden="true" />
          </div>
          <p className="mt-3 truncate text-xl font-semibold text-[var(--text-primary)]">
            {loading ? 'Loading…' : (brand?.brandName ?? 'Unconfigured')}
          </p>
          <p className="mt-2 flex items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
            <span className="truncate">
              {brand?.timezone ?? 'UTC'} · {brand?.primaryLanguage ?? 'en'}
            </span>
            <Link
              href="/brand"
              className="inline-flex shrink-0 items-center gap-1 font-medium text-[var(--accent)] hover:underline"
            >
              Edit <ArrowRight className="h-3 w-3" aria-hidden="true" />
            </Link>
          </p>
        </div>
      </section>

      {/* Four supported platform cards */}
      <section aria-labelledby="platforms-heading" className="space-y-4">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2
              id="platforms-heading"
              className="text-lg font-semibold tracking-tight text-[var(--text-primary)]"
            >
              Platform Connections
            </h2>
            <p className="text-sm text-[var(--text-secondary)]">
              One authorized account per supported platform. TikTok and X are excluded by design.
            </p>
          </div>
          <Link
            href="/accounts"
            className="inline-flex items-center gap-1 text-sm font-medium text-[var(--accent)] hover:underline"
          >
            View details <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        {loading ? (
          <div className="grid gap-4 sm:grid-cols-2">
            {[0, 1, 2, 3].map((i) => (
              <div
                key={i}
                className="surface-card h-44 animate-pulse rounded-2xl bg-[var(--bg-subtle)]"
              />
            ))}
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {accounts?.accounts.map((account) => (
              <PlatformCard key={account.id} account={account} />
            ))}
          </div>
        )}
      </section>

      {/* Recent Audit Activity */}
      <section aria-labelledby="activity-heading" className="space-y-4">
        <div className="flex items-end justify-between gap-2">
          <div>
            <h2
              id="activity-heading"
              className="text-lg font-semibold tracking-tight text-[var(--text-primary)]"
            >
              Recent Activity
            </h2>
            <p className="text-sm text-[var(--text-secondary)]">
              Latest persisted audit events from authentication and configuration actions.
            </p>
          </div>
          <Link
            href="/audit"
            className="inline-flex items-center gap-1 text-sm font-medium text-[var(--accent)] hover:underline"
          >
            Full log <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        <div className="surface-card overflow-hidden rounded-2xl">
          {loading ? (
            <div className="p-6 text-sm text-[var(--text-muted)]">Loading recent activity…</div>
          ) : !audit || audit.items.length === 0 ? (
            <div className="p-6 text-sm text-[var(--text-muted)]">
              No audit events recorded yet.
            </div>
          ) : (
            <ul className="divide-y divide-[var(--border-subtle)]">
              {audit.items.map((entry) => (
                <li
                  key={entry.id}
                  className="flex flex-col gap-2 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <CheckCircle2
                      className={
                        entry.status === 'SUCCESS'
                          ? 'h-4 w-4 shrink-0 text-[var(--success)]'
                          : 'h-4 w-4 shrink-0 text-[var(--danger)]'
                      }
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-[var(--text-primary)]">
                        {formatActionLabel(entry.action)}
                      </p>
                      <p className="truncate text-xs text-[var(--text-muted)]">
                        {entry.actor?.email ?? 'System'} · {entry.entityType}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <Badge tone={entry.status === 'SUCCESS' ? 'success' : 'danger'}>
                      {entry.status}
                    </Badge>
                    <time className="text-xs font-mono text-[var(--text-muted)]">
                      {formatDateTime(entry.createdAt)}
                    </time>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}
