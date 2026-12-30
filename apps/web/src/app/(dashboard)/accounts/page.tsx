'use client';

import type { AccountsListResponse } from '@dxr/shared';
import { useEffect, useState } from 'react';
import { PageHeader } from '@/components/page-header';
import { PlatformCard } from '@/components/platform-card';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { api, ApiError } from '@/lib/api';

export default function AccountsPage() {
  const [data, setData] = useState<AccountsListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    api
      .getAccounts()
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof ApiError ? err.message : 'Unable to load platform accounts.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Connected Accounts"
        description="Manage the single authorized account slot for each supported DXR SocialFlow AI platform."
        actions={
          <Badge tone="neutral">
            {data ? `${data.summary.connectedCount} Connected` : 'Checking…'}
          </Badge>
        }
      />

      <Alert tone="info">
        OAuth connections, token exchange, and social publishing are intentionally excluded from
        Phase 1. The database schema and AES-256-GCM encryption layer are already prepared for Phase
        2 integrations.
      </Alert>

      {error && <Alert tone="danger">{error}</Alert>}

      {loading ? (
        <div className="grid gap-4 md:grid-cols-2">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="surface-card h-56 animate-pulse rounded-2xl bg-[var(--bg-subtle)]"
            />
          ))}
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
