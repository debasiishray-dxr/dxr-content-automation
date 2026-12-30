'use client';

import { AUDIT_ACTIONS, type AuditListResponse } from '@dxr/shared';
import { ChevronLeft, ChevronRight, RefreshCw } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { PageHeader } from '@/components/page-header';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { api, ApiError } from '@/lib/api';
import { formatActionLabel, formatDateTime } from '@/lib/utils';

export default function AuditPage() {
  const [data, setData] = useState<AuditListResponse | null>(null);
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [actionFilter, setActionFilter] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadAudit = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getAudit({
        page,
        limit: 15,
        status: statusFilter || undefined,
        action: actionFilter || undefined,
      });
      setData(res);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load audit log.');
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter, actionFilter]);

  useEffect(() => {
    void loadAudit();
  }, [loadAudit]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Activity Log"
        description="Recorded administrator authentication and workspace configuration events."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor="audit-action-filter" className="sr-only">
              Filter by action
            </label>
            <select
              id="audit-action-filter"
              value={actionFilter}
              onChange={(e) => {
                setPage(1);
                setActionFilter(e.target.value);
              }}
              className="h-9 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-medium text-[var(--text-primary)]"
            >
              <option value="">All actions</option>
              {AUDIT_ACTIONS.map((action) => (
                <option key={action} value={action}>
                  {formatActionLabel(action)}
                </option>
              ))}
            </select>
            <label htmlFor="audit-status-filter" className="sr-only">
              Filter by status
            </label>
            <select
              id="audit-status-filter"
              value={statusFilter}
              onChange={(e) => {
                setPage(1);
                setStatusFilter(e.target.value);
              }}
              className="h-9 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-medium text-[var(--text-primary)]"
            >
              <option value="">All statuses</option>
              <option value="SUCCESS">Success only</option>
              <option value="FAILURE">Failure only</option>
            </select>
            <Button variant="secondary" size="sm" onClick={() => void loadAudit()}>
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Refresh
            </Button>
          </div>
        }
      />

      {error && <Alert tone="danger">{error}</Alert>}

      <div className="surface-card overflow-hidden rounded-2xl">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-xs font-medium uppercase tracking-wider text-[var(--text-muted)]">
              <tr>
                <th className="px-5 py-3">Action</th>
                <th className="px-5 py-3">Actor</th>
                <th className="px-5 py-3">Resource</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3">IP</th>
                <th className="px-5 py-3 text-right">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-[var(--text-muted)]">
                    Loading audit events…
                  </td>
                </tr>
              ) : !data || data.items.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-[var(--text-muted)]">
                    No matching activity entries found.
                  </td>
                </tr>
              ) : (
                data.items.map((item) => (
                  <tr key={item.id} className="hover:bg-[var(--bg-subtle)]/50">
                    <td className="px-5 py-3.5">
                      <p className="font-medium text-[var(--text-primary)]">
                        {formatActionLabel(item.action)}
                      </p>
                      <p className="font-mono text-[11px] text-[var(--text-muted)]">
                        {item.action}
                      </p>
                    </td>
                    <td className="px-5 py-3.5 text-[var(--text-secondary)]">
                      {item.actor?.email ?? 'System'}
                    </td>
                    <td className="px-5 py-3.5 text-[var(--text-secondary)]">{item.entityType}</td>
                    <td className="px-5 py-3.5">
                      <Badge tone={item.status === 'SUCCESS' ? 'success' : 'danger'}>
                        {item.status}
                      </Badge>
                    </td>
                    <td className="px-5 py-3.5 font-mono text-xs text-[var(--text-muted)]">
                      {item.ipAddress ?? '—'}
                    </td>
                    <td className="px-5 py-3.5 text-right font-mono text-xs text-[var(--text-muted)]">
                      {formatDateTime(item.createdAt)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {data && (
          <div className="flex flex-col gap-3 border-t border-[var(--border-subtle)] px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-[var(--text-muted)]">
              Page {data.pagination.page} of {data.pagination.totalPages} ({data.pagination.total}{' '}
              total {data.pagination.total === 1 ? 'event' : 'events'})
            </p>
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                disabled={page <= 1 || loading}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                Previous
              </Button>
              <Button
                variant="secondary"
                size="sm"
                disabled={page >= data.pagination.totalPages || loading}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
