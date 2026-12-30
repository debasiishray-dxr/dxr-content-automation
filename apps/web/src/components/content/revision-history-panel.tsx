'use client';

import {
  PLATFORM_CONTENT_RULES,
  type ContentRevisionDto,
  type ContentVariantHistoryResponse,
  type Platform,
} from '@dxr/shared';
import { CheckCircle2, History, Loader2, RotateCcw, ShieldOff } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { SlidePanel } from '@/components/ui/slide-panel';
import { api, ApiError } from '@/lib/api';
import { computeLineDiff } from '@/lib/text-diff';
import { cn, formatDateTime } from '@/lib/utils';

export interface RevisionHistoryPanelProps {
  open: boolean;
  postId: string;
  activePlatform: Platform | null;
  currentPostTitle: string;
  currentPostCaption: string;
  currentVariantTitle: string | null;
  currentVariantCaption: string;
  refreshKey: number;
  onClose: () => void;
  onRestorePostRevision: (revisionNumber: number) => Promise<void>;
  onRestoreVariantRevision: (platform: Platform, revisionNumber: number) => Promise<void>;
}

function DiffBlock({ label, before, after }: { label: string; before: string; after: string }) {
  const lines = computeLineDiff(before, after);
  const changed = before !== after;

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-[11px]">
        <span className="font-semibold text-[var(--text-secondary)]">{label}</span>
        <Badge tone={changed ? 'warning' : 'neutral'}>{changed ? 'Changed' : 'Unchanged'}</Badge>
      </div>
      <div className="max-h-44 overflow-y-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] font-mono text-[11px]">
        {lines.length === 0 ? (
          <p className="px-3 py-2 italic text-[var(--text-muted)]">(empty)</p>
        ) : (
          lines.map((line, i) => (
            <div
              key={`${line.kind}-${i}`}
              className={cn(
                'whitespace-pre-wrap break-words px-3 py-0.5',
                line.kind === 'removed' && 'bg-rose-500/10 text-rose-300',
                line.kind === 'added' && 'bg-emerald-500/10 text-emerald-300',
                line.kind === 'equal' && 'text-[var(--text-muted)]',
              )}
            >
              <span className="mr-2 select-none opacity-60">
                {line.kind === 'removed' ? '-' : line.kind === 'added' ? '+' : ' '}
              </span>
              {line.text || ' '}
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export function RevisionHistoryPanel({
  open,
  postId,
  activePlatform,
  currentPostTitle,
  currentPostCaption,
  currentVariantTitle,
  currentVariantCaption,
  refreshKey,
  onClose,
  onRestorePostRevision,
  onRestoreVariantRevision,
}: RevisionHistoryPanelProps) {
  const [scope, setScope] = useState<'post' | 'variant' | 'approvals'>('post');
  const [loading, setLoading] = useState(false);
  const [restoring, setRestoring] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [postRevisions, setPostRevisions] = useState<ContentRevisionDto[]>([]);
  const [variantHistory, setVariantHistory] = useState<ContentVariantHistoryResponse | null>(null);
  const [selectedPostRev, setSelectedPostRev] = useState<number | null>(null);
  const [selectedVariantRev, setSelectedVariantRev] = useState<number | null>(null);

  useEffect(() => {
    if (!activePlatform && scope !== 'post') {
      setScope('post');
    }
  }, [activePlatform, scope]);

  const loadHistory = useCallback(async () => {
    if (!open) return;
    setLoading(true);
    setError(null);
    try {
      const [postRevs, varHist] = await Promise.all([
        api.getContentRevisions(postId),
        activePlatform ? api.getVariantHistory(postId, activePlatform) : Promise.resolve(null),
      ]);
      setPostRevisions(postRevs);
      setVariantHistory(varHist);
      setSelectedPostRev((prev) =>
        prev && postRevs.some((r) => r.revisionNumber === prev)
          ? prev
          : (postRevs[1]?.revisionNumber ?? postRevs[0]?.revisionNumber ?? null),
      );
      if (varHist) {
        setSelectedVariantRev((prev) =>
          prev && varHist.revisions.some((r) => r.revisionNumber === prev)
            ? prev
            : (varHist.revisions[1]?.revisionNumber ??
              varHist.revisions[0]?.revisionNumber ??
              null),
        );
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load revision history.');
    } finally {
      setLoading(false);
    }
  }, [open, postId, activePlatform]);

  useEffect(() => {
    void loadHistory();
  }, [loadHistory, refreshKey]);

  const inspectedPostRev = postRevisions.find((r) => r.revisionNumber === selectedPostRev) ?? null;
  const inspectedVariantRev =
    variantHistory?.revisions.find((r) => r.revisionNumber === selectedVariantRev) ?? null;

  async function handleRestorePost(revNum: number) {
    setRestoring(revNum);
    setError(null);
    try {
      await onRestorePostRevision(revNum);
      await loadHistory();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to restore post revision.');
    } finally {
      setRestoring(null);
    }
  }

  async function handleRestoreVariant(revNum: number) {
    if (!activePlatform) return;
    setRestoring(revNum);
    setError(null);
    try {
      await onRestoreVariantRevision(activePlatform, revNum);
      await loadHistory();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to restore variant revision.');
    } finally {
      setRestoring(null);
    }
  }

  return (
    <SlidePanel
      open={open}
      title="Revision & Approval History"
      description="Restoring a previous revision always appends a new revision — history is never deleted."
      onClose={onClose}
    >
      <div className="space-y-4">
        <div
          role="tablist"
          aria-label="History scope"
          className="flex flex-wrap gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={scope === 'post'}
            onClick={() => setScope('post')}
            className={cn(
              'flex-1 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors',
              scope === 'post'
                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]',
            )}
          >
            Master ({postRevisions.length})
          </button>
          {activePlatform && (
            <>
              <button
                type="button"
                role="tab"
                aria-selected={scope === 'variant'}
                onClick={() => setScope('variant')}
                className={cn(
                  'flex-1 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors',
                  scope === 'variant'
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]',
                )}
              >
                {PLATFORM_CONTENT_RULES[activePlatform].label} (
                {variantHistory?.revisions.length ?? 0})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={scope === 'approvals'}
                onClick={() => setScope('approvals')}
                className={cn(
                  'flex-1 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors',
                  scope === 'approvals'
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]',
                )}
              >
                Approvals ({variantHistory?.approvals.length ?? 0})
              </button>
            </>
          )}
        </div>

        {error && <Alert tone="danger">{error}</Alert>}

        {loading ? (
          <div className="flex items-center justify-center py-12 text-xs text-[var(--text-muted)]">
            <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
            Loading history…
          </div>
        ) : scope === 'post' ? (
          <div className="space-y-4">
            <div className="space-y-2">
              {postRevisions.map((rev, idx) => (
                <button
                  key={rev.id}
                  type="button"
                  onClick={() => setSelectedPostRev(rev.revisionNumber)}
                  className={cn(
                    'w-full rounded-xl border p-3 text-left transition-colors',
                    selectedPostRev === rev.revisionNumber
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)]/50'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:border-[var(--border-strong)]',
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Badge tone={idx === 0 ? 'accent' : 'neutral'}>v{rev.revisionNumber}</Badge>
                      {idx === 0 && (
                        <span className="text-[10px] font-medium uppercase text-[var(--accent)]">
                          Current
                        </span>
                      )}
                      {rev.restoredFromRevision && (
                        <span className="text-[10px] text-[var(--text-muted)]">
                          from v{rev.restoredFromRevision}
                        </span>
                      )}
                    </div>
                    <span className="text-[10px] text-[var(--text-muted)]">
                      {formatDateTime(rev.createdAt)}
                    </span>
                  </div>
                  <p className="mt-1 truncate text-xs text-[var(--text-secondary)]">
                    {rev.changeSummary ?? 'Saved draft revision'}
                  </p>
                </button>
              ))}
            </div>

            {inspectedPostRev && (
              <div className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-[var(--text-primary)]">
                    Compare v{inspectedPostRev.revisionNumber} → Current
                  </p>
                  {inspectedPostRev.revisionNumber !== postRevisions[0]?.revisionNumber && (
                    <Button
                      variant="primary"
                      size="sm"
                      disabled={restoring !== null}
                      onClick={() => void handleRestorePost(inspectedPostRev.revisionNumber)}
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      {restoring === inspectedPostRev.revisionNumber
                        ? 'Restoring…'
                        : `Restore v${inspectedPostRev.revisionNumber}`}
                    </Button>
                  )}
                </div>

                <DiffBlock
                  label="Post Title"
                  before={inspectedPostRev.title}
                  after={currentPostTitle}
                />
                <DiffBlock
                  label="Master Caption"
                  before={inspectedPostRev.masterCaption}
                  after={currentPostCaption}
                />
              </div>
            )}
          </div>
        ) : scope === 'variant' && activePlatform && variantHistory ? (
          <div className="space-y-4">
            <div className="space-y-2">
              {variantHistory.revisions.map((rev, idx) => (
                <button
                  key={rev.id}
                  type="button"
                  onClick={() => setSelectedVariantRev(rev.revisionNumber)}
                  className={cn(
                    'w-full rounded-xl border p-3 text-left transition-colors',
                    selectedVariantRev === rev.revisionNumber
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)]/50'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:border-[var(--border-strong)]',
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Badge tone={idx === 0 ? 'accent' : 'neutral'}>v{rev.revisionNumber}</Badge>
                      {variantHistory.approvalStatus === 'APPROVED' &&
                        variantHistory.approvedRevision === rev.revisionNumber && (
                          <Badge tone="success">Approved</Badge>
                        )}
                      {rev.restoredFromRevision && (
                        <span className="text-[10px] text-[var(--text-muted)]">
                          from v{rev.restoredFromRevision}
                        </span>
                      )}
                    </div>
                    <span className="text-[10px] text-[var(--text-muted)]">
                      {formatDateTime(rev.createdAt)}
                    </span>
                  </div>
                  <p className="mt-1 truncate text-xs text-[var(--text-secondary)]">
                    {rev.changeSummary ?? 'Updated platform variant'} · {rev.mediaAssetIds.length}{' '}
                    media
                  </p>
                </button>
              ))}
            </div>

            {inspectedVariantRev && (
              <div className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-[var(--text-primary)]">
                    Compare v{inspectedVariantRev.revisionNumber} → Current
                  </p>
                  {inspectedVariantRev.revisionNumber !==
                    variantHistory.revisions[0]?.revisionNumber && (
                    <Button
                      variant="primary"
                      size="sm"
                      disabled={restoring !== null}
                      onClick={() => void handleRestoreVariant(inspectedVariantRev.revisionNumber)}
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      {restoring === inspectedVariantRev.revisionNumber
                        ? 'Restoring…'
                        : `Restore v${inspectedVariantRev.revisionNumber}`}
                    </Button>
                  )}
                </div>

                {PLATFORM_CONTENT_RULES[activePlatform].titleSupported && (
                  <DiffBlock
                    label={PLATFORM_CONTENT_RULES[activePlatform].titleLabel}
                    before={inspectedVariantRev.title ?? ''}
                    after={currentVariantTitle ?? ''}
                  />
                )}
                <DiffBlock
                  label={PLATFORM_CONTENT_RULES[activePlatform].captionLabel}
                  before={inspectedVariantRev.caption}
                  after={currentVariantCaption}
                />
                <p className="text-[11px] text-[var(--text-muted)]">
                  Restoring creates a new revision and automatically invalidates any active
                  approval.
                </p>
              </div>
            )}
          </div>
        ) : scope === 'approvals' && variantHistory ? (
          <div className="space-y-2.5">
            {variantHistory.approvals.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[var(--border-subtle)] p-6 text-center text-xs text-[var(--text-muted)]">
                <History className="mx-auto mb-2 h-6 w-6 opacity-60" aria-hidden="true" />
                No approval events recorded for this platform variant yet.
              </div>
            ) : (
              variantHistory.approvals.map((entry) => (
                <div
                  key={entry.id}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {entry.action === 'APPROVED' ? (
                        <CheckCircle2
                          className="h-4 w-4 text-[var(--success)]"
                          aria-hidden="true"
                        />
                      ) : (
                        <ShieldOff className="h-4 w-4 text-[var(--warning)]" aria-hidden="true" />
                      )}
                      <span className="text-xs font-semibold text-[var(--text-primary)]">
                        {entry.action === 'APPROVED' ? 'Approved' : 'Revoked'} v
                        {entry.revisionNumber}
                      </span>
                    </div>
                    <span className="text-[10px] text-[var(--text-muted)]">
                      {formatDateTime(entry.createdAt)}
                    </span>
                  </div>
                  {entry.note && (
                    <p className="mt-1 text-xs text-[var(--text-secondary)]">{entry.note}</p>
                  )}
                  <p className="mt-1 text-[10px] text-[var(--text-muted)]">
                    By {entry.actor?.email ?? 'Unknown'}
                  </p>
                </div>
              ))
            )}
          </div>
        ) : null}
      </div>
    </SlidePanel>
  );
}
