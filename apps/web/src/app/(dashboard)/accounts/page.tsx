'use client';

import type { AccountsListResponse } from '@dxr/shared';
import { RefreshCw } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { PageHeader } from '@/components/page-header';
import { PlatformCard } from '@/components/platform-card';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { api, ApiError } from '@/lib/api';

export default function AccountsPage() {
  const [data, setData] = useState<AccountsListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadAccounts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getAccounts();
      setData(res);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load platform accounts.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAccounts();
  }, [loadAccounts]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Social Accounts"
        description="Manage the single authorized account slot for Instagram, Facebook, YouTube, and WhatsApp Channel."
        actions={
          <div className="flex items-center gap-2">
            <Badge tone="neutral">
              {data
                ? `${data.summary.connectedCount} / ${data.summary.totalPlatforms} Connected`
                : 'Loading…'}
            </Badge>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void loadAccounts()}
              disabled={loading}
            >
              <RefreshCw
                className={loading ? 'h-3.5 w-3.5 animate-spin' : 'h-3.5 w-3.5'}
                aria-hidden="true"
              />
              Refresh
            </Button>
          </div>
        }
      />

      <Alert tone="info">
        OAuth connections, token exchange, and automated publishing are not implemented in Phase 2.
        Each card below reflects live database status from PostgreSQL; TikTok and X are excluded by
        product scope.
      </Alert>

      {error && (
        <Alert tone="danger">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <span>{error}</span>
            <Button variant="secondary" size="sm" onClick={() => void loadAccounts()}>
              Retry
            </Button>
          </div>
        </Alert>
      )}

      {data && !error && (
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="surface-card rounded-2xl p-4">
            <p className="text-xs uppercase tracking-wider text-[var(--text-muted)]">Supported</p>
            <p className="mt-1 text-xl font-semibold text-[var(--text-primary)]">
              {data.summary.totalPlatforms} platforms
            </p>
          </div>
          <div className="surface-card rounded-2xl p-4">
            <p className="text-xs uppercase tracking-wider text-[var(--text-muted)]">Connected</p>
            <p className="mt-1 text-xl font-semibold text-[var(--text-primary)]">
              {data.summary.connectedCount}
            </p>
          </div>
          <div className="surface-card rounded-2xl p-4">
            <p className="text-xs uppercase tracking-wider text-[var(--text-muted)]">
              Not Connected
            </p>
            <p className="mt-1 text-xl font-semibold text-[var(--text-primary)]">
              {data.summary.notConnectedCount}
            </p>
          </div>
        </div>
      )}

      {loading ? (
        <div className="grid gap-4 md:grid-cols-2">
          <Skeleton className="h-56 rounded-2xl" />
          <Skeleton className="h-56 rounded-2xl" />
          <Skeleton className="h-56 rounded-2xl" />
          <Skeleton className="h-56 rounded-2xl" />
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {data?.accounts.map((account) => (
            <PlatformCard key={account.id} account={account} detailed />
          ))}
        </div>
      )}
    </div>
  );
}
