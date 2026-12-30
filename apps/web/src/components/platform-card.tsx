import type { SocialAccountDto } from '@dxr/shared';
import { Lock } from 'lucide-react';
import { PlatformIcon } from './platform-icon';
import { Badge } from './ui/badge';

export function PlatformCard({
  account,
  detailed = false,
}: {
  account: SocialAccountDto;
  detailed?: boolean;
}) {
  const statusLabel =
    account.status === 'NOT_CONNECTED'
      ? 'Not Connected'
      : account.status === 'CONNECTED'
        ? 'Connected'
        : account.status === 'EXPIRED'
          ? 'Expired'
          : account.status === 'ERROR'
            ? 'Error'
            : 'Disconnected';

  const statusTone =
    account.status === 'CONNECTED'
      ? 'success'
      : account.status === 'ERROR'
        ? 'danger'
        : account.status === 'EXPIRED'
          ? 'warning'
          : 'neutral';

  return (
    <article
      className="surface-card flex flex-col justify-between gap-4 rounded-2xl p-5 transition-colors hover:border-[var(--border-strong)]"
      aria-label={`${account.displayLabel} integration status`}
    >
      <div className="space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <PlatformIcon platform={account.platform} />
            <div className="min-w-0">
              <h3 className="truncate text-base font-semibold tracking-tight text-[var(--text-primary)]">
                {account.displayLabel}
              </h3>
              <p className="text-xs font-mono text-[var(--text-muted)]">1 account limit</p>
            </div>
          </div>
          <Badge tone={statusTone}>{statusLabel}</Badge>
        </div>

        <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
          {account.description}
        </p>

        {detailed && (
          <dl className="grid grid-cols-2 gap-3 border-t border-[var(--border-subtle)] pt-4 text-xs">
            <div>
              <dt className="text-[var(--text-muted)]">Authorized Handle</dt>
              <dd className="mt-1 font-medium text-[var(--text-primary)]">
                {account.externalHandle ?? '—'}
              </dd>
            </div>
            <div>
              <dt className="text-[var(--text-muted)]">Token Storage</dt>
              <dd className="mt-1 font-medium text-[var(--text-primary)]">AES-256-GCM Ready</dd>
            </div>
            <div>
              <dt className="text-[var(--text-muted)]">Authorized Scopes</dt>
              <dd className="mt-1 font-medium text-[var(--text-primary)]">
                {account.scopes.length > 0 ? account.scopes.join(', ') : 'None'}
              </dd>
            </div>
            <div>
              <dt className="text-[var(--text-muted)]">Last Synced</dt>
              <dd className="mt-1 font-medium text-[var(--text-primary)]">
                {account.lastSyncedAt
                  ? new Date(account.lastSyncedAt).toLocaleDateString()
                  : 'Never'}
              </dd>
            </div>
            <div className="col-span-2">
              <dt className="text-[var(--text-muted)]">Integration Status</dt>
              <dd className="mt-1 text-[var(--text-secondary)]">{account.integrationNote}</dd>
            </div>
          </dl>
        )}
      </div>

      <div className="flex items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3.5">
        <span className="inline-flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
          <Lock className="h-3.5 w-3.5" aria-hidden="true" />
          OAuth unavailable (coming later)
        </span>
        <button
          type="button"
          disabled
          aria-disabled="true"
          className="cursor-not-allowed rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-1.5 text-xs font-medium text-[var(--text-muted)] opacity-80"
        >
          Connect
        </button>
      </div>
    </article>
  );
}
