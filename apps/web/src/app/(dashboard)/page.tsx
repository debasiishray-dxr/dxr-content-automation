'use client';

import type {
  AccountsListResponse,
  AuditListResponse,
  BrandProfileDto,
  ContentListResponse,
  HealthResponse,
  MediaListResponse,
} from '@dxr/shared';
import {
  ArrowRight,
  CheckCircle2,
  Database,
  FileText,
  Images,
  Link2,
  Palette,
  RefreshCw,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { PlatformCard } from '@/components/platform-card';
import { PlatformIcon } from '@/components/platform-icon';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Skeleton } from '@/components/ui/skeleton';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { draftHref } from '@/lib/demo-mode';
import { formatActionLabel, formatBytes, formatDateTime } from '@/lib/utils';

export default function OverviewPage() {
  const { auth } = useAuth();
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [accounts, setAccounts] = useState<AccountsListResponse | null>(null);
  const [brand, setBrand] = useState<BrandProfileDto | null>(null);
  const [audit, setAudit] = useState<AuditListResponse | null>(null);
  const [media, setMedia] = useState<MediaListResponse | null>(null);
  const [content, setContent] = useState<ContentListResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [healthRes, accountsRes, brandRes, auditRes, mediaRes, contentRes] = await Promise.all([
        api.health(),
        api.getAccounts(),
        api.getBrand(),
        api.getAudit({ page: 1, limit: 5 }),
        api.listMedia({ page: 1, limit: 1 }),
        api.listContent({ page: 1, limit: 4, sortBy: 'updatedAt', sortDir: 'desc' }),
      ]);
      setHealth(healthRes);
      setAccounts(accountsRes);
      setBrand(brandRes);
      setAudit(auditRes);
      setMedia(mediaRes);
      setContent(contentRes);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load workspace overview.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const firstName = (auth?.user.displayName ?? 'DXR').split(' ')[0];

  return (
    <div className="space-y-8">
      {/* Welcome Banner */}
      <section
        aria-label="Welcome"
        className="surface-card flex flex-col gap-5 rounded-2xl p-6 sm:flex-row sm:items-center sm:justify-between sm:p-7"
      >
        <div className="space-y-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="accent">Phase 4 · Content Studio</Badge>
            {brand?.primaryLanguage && (
              <span className="text-xs font-mono text-[var(--text-muted)]">
                {brand.primaryLanguage.toUpperCase()} · {brand.timezone}
              </span>
            )}
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-3xl">
            Welcome back, {firstName}
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-[var(--text-secondary)]">
            {brand?.tagline
              ? `${brand.brandName} — ${brand.tagline}`
              : 'Private single-administrator studio for managing DXR brand voice, media organization, content drafts, and connected channels.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void loadOverview()}
            disabled={loading}
          >
            <RefreshCw
              className={loading ? 'h-3.5 w-3.5 animate-spin' : 'h-3.5 w-3.5'}
              aria-hidden="true"
            />
            Refresh
          </Button>
          <Link
            href="/brand"
            className="inline-flex h-8 items-center justify-center gap-1.5 rounded-lg bg-[var(--accent)] px-3 text-xs font-medium text-[var(--accent-fg)] transition-opacity hover:opacity-90"
          >
            <Palette className="h-3.5 w-3.5" aria-hidden="true" />
            Edit Brand Profile
          </Link>
        </div>
      </section>

      {error && (
        <Alert tone="danger">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <span>{error}</span>
            <Button variant="secondary" size="sm" onClick={() => void loadOverview()}>
              Retry
            </Button>
          </div>
        </Alert>
      )}

      {/* Real-data Summary Cards — Zero fabricated metrics */}
      <section aria-label="Workspace metrics" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="surface-card rounded-2xl p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium uppercase tracking-wider text-[var(--text-muted)]">
              Connected Accounts
            </span>
            <Link2 className="h-4 w-4 text-[var(--text-muted)]" aria-hidden="true" />
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
              {loading
                ? '—'
                : `${accounts?.summary.connectedCount ?? 0} / ${accounts?.summary.totalPlatforms ?? 4}`}
            </span>
            <span className="text-xs text-[var(--text-muted)]">active</span>
          </div>
          <p className="mt-2 text-xs text-[var(--text-muted)]">
            {loading
              ? 'Loading connection status…'
              : `${accounts?.summary.notConnectedCount ?? 4} awaiting OAuth setup`}
          </p>
        </div>

        <div className="surface-card rounded-2xl p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium uppercase tracking-wider text-[var(--text-muted)]">
              Content Drafts
            </span>
            <FileText className="h-4 w-4 text-[var(--text-muted)]" aria-hidden="true" />
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
              {loading ? '—' : (content?.summary.totalCount ?? 0)}
            </span>
            <span className="text-xs text-[var(--text-muted)]">saved</span>
          </div>
          <p className="mt-2 text-xs text-[var(--text-muted)]">
            {loading
              ? 'Loading drafts…'
              : `${content?.summary.readyCount ?? 0} ready · ${content?.summary.inReviewCount ?? 0} in review`}
          </p>
        </div>

        <div className="surface-card rounded-2xl p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium uppercase tracking-wider text-[var(--text-muted)]">
              Media Library
            </span>
            <Images className="h-4 w-4 text-[var(--text-muted)]" aria-hidden="true" />
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
              {loading ? '—' : (media?.summary.totalCount ?? 0)}
            </span>
            <span className="text-xs text-[var(--text-muted)]">
              {media?.summary.totalCount === 1 ? 'asset' : 'assets'}
            </span>
          </div>
          <p className="mt-2 text-xs text-[var(--text-muted)]">
            {loading
              ? 'Loading storage usage…'
              : `${formatBytes(media?.summary.totalBytes ?? 0)} stored locally`}
          </p>
        </div>

        <div className="surface-card rounded-2xl p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium uppercase tracking-wider text-[var(--text-muted)]">
              API & Database
            </span>
            <Database className="h-4 w-4 text-[var(--text-muted)]" aria-hidden="true" />
          </div>
          <div className="mt-3 flex items-center gap-2">
            <span className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
              {loading ? '—' : health?.status === 'ok' ? 'Healthy' : 'Degraded'}
            </span>
          </div>
          <p className="mt-2 text-xs text-[var(--text-muted)]">
            {health
              ? `PostgreSQL ${health.database} · ${formatDateTime(health.timestamp)}`
              : 'Live health probe'}
          </p>
        </div>
      </section>

      {/* Quick Actions */}
      <section aria-labelledby="quick-actions-heading" className="space-y-3">
        <h2
          id="quick-actions-heading"
          className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--text-muted)]"
        >
          Quick Actions
        </h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              href: '/drafts',
              title: 'Content Drafts',
              desc: 'Create drafts, variants, previews & approvals',
              icon: FileText,
            },
            {
              href: '/media',
              title: 'Media Library',
              desc: 'Upload, preview & manage assets',
              icon: Images,
            },
            {
              href: '/accounts',
              title: 'Social Accounts',
              desc: 'Inspect 4 supported platform slots',
              icon: Link2,
            },
            {
              href: '/brand',
              title: 'Brand Profile',
              desc: 'Update voice, colors & guidelines',
              icon: Palette,
            },
          ].map((action) => {
            const Icon = action.icon;
            return (
              <Link
                key={action.href}
                href={action.href}
                className="surface-card group flex items-start gap-3.5 rounded-2xl p-4 transition-all hover:border-[var(--border-strong)] hover:bg-[var(--bg-elevated)]"
              >
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--accent)]">
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="flex items-center justify-between gap-1 text-sm font-semibold text-[var(--text-primary)]">
                    <span className="truncate">{action.title}</span>
                    <ArrowRight
                      className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)] transition-transform group-hover:translate-x-0.5 group-hover:text-[var(--accent)]"
                      aria-hidden="true"
                    />
                  </p>
                  <p className="mt-0.5 text-xs leading-relaxed text-[var(--text-muted)]">
                    {action.desc}
                  </p>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Content Overview & Recent Activity split */}
      <div className="grid gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader className="flex-row items-center justify-between gap-3 space-y-0">
            <div>
              <CardTitle>Recent Content</CardTitle>
              <CardDescription>Drafts and preview-ready posts across DXR channels.</CardDescription>
            </div>
            <Link
              href="/drafts"
              className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-[var(--accent)] hover:underline"
            >
              Open Drafts <ArrowRight className="h-3 w-3" aria-hidden="true" />
            </Link>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="space-y-3">
                <Skeleton className="h-14 w-full" />
                <Skeleton className="h-14 w-full" />
                <Skeleton className="h-14 w-full" />
              </div>
            ) : !content || content.items.length === 0 ? (
              <EmptyState
                icon={<FileText className="h-5 w-5" aria-hidden="true" />}
                title="No content drafts yet"
                description="Create your first draft in the Content Creation Studio with multi-platform variants, Phase 3 media, live previews, and revision approvals."
                actions={
                  <>
                    <Link
                      href="/drafts/new"
                      className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl bg-[var(--accent)] px-3.5 text-xs font-medium text-[var(--accent-fg)] hover:opacity-90"
                    >
                      New Content Draft
                    </Link>
                    <Link
                      href="/media"
                      className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                    >
                      Open Media Library
                    </Link>
                  </>
                }
              />
            ) : (
              <div className="divide-y divide-[var(--border-subtle)]">
                {content.items.map((item) => (
                  <Link
                    key={item.id}
                    href={draftHref(item.id)}
                    className="flex items-center justify-between gap-3 py-3 transition-colors hover:text-[var(--accent)]"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <p className="truncate text-sm font-medium text-[var(--text-primary)]">
                        {item.title}
                      </p>
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
                        <span>v{item.currentRevision}</span>
                        <span>·</span>
                        <span>{formatDateTime(item.updatedAt)}</span>
                        {item.platforms.map((p) => (
                          <PlatformIcon key={p} platform={p} className="h-3.5 w-3.5 rounded" />
                        ))}
                      </div>
                    </div>
                    <Badge
                      tone={
                        item.status === 'READY'
                          ? 'success'
                          : item.status === 'IN_REVIEW'
                            ? 'warning'
                            : item.status === 'IDEA'
                              ? 'accent'
                              : 'neutral'
                      }
                    >
                      {item.status === 'IN_REVIEW'
                        ? 'In Review'
                        : item.status === 'READY'
                          ? 'Ready'
                          : item.status === 'IDEA'
                            ? 'Idea'
                            : 'Draft'}
                    </Badge>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader className="flex-row items-center justify-between gap-3 space-y-0">
            <div>
              <CardTitle>Recent Activity</CardTitle>
              <CardDescription>Latest persisted audit events.</CardDescription>
            </div>
            <Link
              href="/audit"
              className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-[var(--accent)] hover:underline"
            >
              View all <ArrowRight className="h-3 w-3" aria-hidden="true" />
            </Link>
          </CardHeader>
          <div className="divide-y divide-[var(--border-subtle)]">
            {loading ? (
              <div className="space-y-3 p-5">
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
              </div>
            ) : !audit || audit.items.length === 0 ? (
              <div className="p-6 text-center text-sm text-[var(--text-muted)]">
                No audit events recorded yet.
              </div>
            ) : (
              audit.items.map((entry) => (
                <div key={entry.id} className="flex items-start justify-between gap-3 px-5 py-3.5">
                  <div className="flex items-start gap-2.5 min-w-0">
                    {entry.status === 'SUCCESS' ? (
                      <CheckCircle2
                        className="mt-0.5 h-4 w-4 shrink-0 text-[var(--success)]"
                        aria-hidden="true"
                      />
                    ) : (
                      <XCircle
                        className="mt-0.5 h-4 w-4 shrink-0 text-[var(--danger)]"
                        aria-hidden="true"
                      />
                    )}
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-[var(--text-primary)]">
                        {formatActionLabel(entry.action)}
                      </p>
                      <p className="truncate text-xs text-[var(--text-muted)]">
                        {entry.actor?.email ?? 'System'} · {formatDateTime(entry.createdAt)}
                      </p>
                    </div>
                  </div>
                  <Badge tone={entry.status === 'SUCCESS' ? 'success' : 'danger'}>
                    {entry.status}
                  </Badge>
                </div>
              ))
            )}
          </div>
        </Card>
      </div>

      {/* Supported Platform Connections */}
      <section aria-labelledby="platforms-heading" className="space-y-4">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2
              id="platforms-heading"
              className="text-lg font-semibold tracking-tight text-[var(--text-primary)]"
            >
              Connected Social Accounts
            </h2>
            <p className="text-sm text-[var(--text-secondary)]">
              Exactly one authorized account per supported platform. TikTok and X are excluded by
              product scope.
            </p>
          </div>
          <Link
            href="/accounts"
            className="inline-flex items-center gap-1 text-sm font-medium text-[var(--accent)] hover:underline"
          >
            Manage accounts <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        {loading ? (
          <div className="grid gap-4 sm:grid-cols-2">
            <Skeleton className="h-44 rounded-2xl" />
            <Skeleton className="h-44 rounded-2xl" />
            <Skeleton className="h-44 rounded-2xl" />
            <Skeleton className="h-44 rounded-2xl" />
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {accounts?.accounts.map((account) => (
              <PlatformCard key={account.id} account={account} />
            ))}
          </div>
        )}
      </section>

      <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-5 text-xs text-[var(--text-muted)]">
        <span className="inline-flex items-center gap-1.5">
          <ShieldCheck className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
          DXR SocialFlow AI · Single-Administrator Workspace
        </span>
        <span>All displayed metrics reflect live backend state; no synthetic analytics.</span>
      </footer>
    </div>
  );
}
