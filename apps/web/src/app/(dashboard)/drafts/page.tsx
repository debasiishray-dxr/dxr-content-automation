'use client';

import {
  PLATFORM_METADATA,
  SUPPORTED_PLATFORMS,
  type ContentListResponse,
  type ContentPostSummaryDto,
  type ContentSortDir,
  type ContentSortField,
  type ContentStatus,
  type Platform,
} from '@dxr/shared';
import {
  CheckCircle2,
  Copy,
  FileAudio,
  FileText,
  Film,
  LayoutGrid,
  List,
  PenLine,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { PageHeader } from '@/components/page-header';
import { PlatformIcon } from '@/components/platform-icon';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/field';
import { Skeleton } from '@/components/ui/skeleton';
import { api, ApiError } from '@/lib/api';
import { draftHref } from '@/lib/demo-mode';
import { cn, formatDateTime } from '@/lib/utils';
import type { ViewMode } from '@/lib/workspace-filters';

type StatusTab = 'ALL' | ContentStatus;

const STATUS_TABS: ReadonlyArray<{ value: StatusTab; label: string }> = [
  { value: 'ALL', label: 'All' },
  { value: 'IDEA', label: 'Idea' },
  { value: 'DRAFT', label: 'Draft' },
  { value: 'IN_REVIEW', label: 'In Review' },
  { value: 'READY', label: 'Ready' },
];

type SortOption = 'updatedAt:desc' | 'updatedAt:asc' | 'createdAt:desc' | 'createdAt:asc';

function statusBadgeTone(status: ContentStatus) {
  if (status === 'READY') return 'success' as const;
  if (status === 'IN_REVIEW') return 'warning' as const;
  if (status === 'IDEA') return 'accent' as const;
  return 'neutral' as const;
}

function statusDisplayLabel(status: ContentStatus): string {
  if (status === 'IN_REVIEW') return 'In Review';
  if (status === 'READY') return 'Ready';
  if (status === 'IDEA') return 'Idea';
  return 'Draft';
}

export default function DraftsPage() {
  const router = useRouter();
  const [data, setData] = useState<ContentListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [status, setStatus] = useState<StatusTab>('ALL');
  const [platform, setPlatform] = useState<Platform | 'ALL'>('ALL');
  const [sort, setSort] = useState<SortOption>('updatedAt:desc');
  const [viewMode, setViewMode] = useState<ViewMode>('grid');

  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearchQuery(searchInput.trim());
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const loadDrafts = useCallback(async () => {
    setLoading(true);
    setError(null);
    const [sortBy, sortDir] = sort.split(':') as [ContentSortField, ContentSortDir];
    try {
      const res = await api.listContent({
        page: 1,
        limit: 40,
        search: searchQuery || undefined,
        status: status === 'ALL' ? undefined : status,
        platform: platform === 'ALL' ? undefined : platform,
        sortBy,
        sortDir,
      });
      setData(res);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load content drafts.');
    } finally {
      setLoading(false);
    }
  }, [searchQuery, status, platform, sort]);

  useEffect(() => {
    void loadDrafts();
  }, [loadDrafts]);

  async function handleDuplicate(post: ContentPostSummaryDto) {
    setBusyId(post.id);
    setError(null);
    try {
      const copy = await api.duplicateContent(post.id);
      setNotice(`Duplicated "${post.title}" as "${copy.title}".`);
      await loadDrafts();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to duplicate draft.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(post: ContentPostSummaryDto) {
    setBusyId(post.id);
    setError(null);
    try {
      await api.deleteContent(post.id);
      setConfirmDeleteId(null);
      setNotice(`Deleted "${post.title}" and all associated revisions.`);
      await loadDrafts();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to delete draft.');
    } finally {
      setBusyId(null);
    }
  }

  function resetFilters() {
    setSearchInput('');
    setSearchQuery('');
    setStatus('ALL');
    setPlatform('ALL');
    setSort('updatedAt:desc');
  }

  function tabCount(tab: StatusTab): number {
    if (!data) return 0;
    if (tab === 'ALL') return data.summary.totalCount;
    if (tab === 'IDEA') return data.summary.ideaCount;
    if (tab === 'DRAFT') return data.summary.draftCount;
    if (tab === 'IN_REVIEW') return data.summary.inReviewCount;
    return data.summary.readyCount;
  }

  const hasFilters = searchQuery.length > 0 || status !== 'ALL' || platform !== 'ALL';
  const items = data?.items ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Content Drafts"
        description="Create, tailor per platform, compare revisions, and approve drafts across DXR channels."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void loadDrafts()}
              disabled={loading}
            >
              <RefreshCw
                className={loading ? 'h-3.5 w-3.5 animate-spin' : 'h-3.5 w-3.5'}
                aria-hidden="true"
              />
              Refresh
            </Button>
            <Link
              href="/drafts/new"
              className="inline-flex h-8 items-center justify-center gap-1.5 rounded-lg bg-[var(--accent)] px-3 text-xs font-medium text-[var(--accent-fg)] transition-opacity hover:opacity-90"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              New Content
            </Link>
          </div>
        }
      />

      {error && (
        <Alert tone="danger">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <span>{error}</span>
            <Button variant="secondary" size="sm" onClick={() => void loadDrafts()}>
              Retry
            </Button>
          </div>
        </Alert>
      )}
      {notice && <Alert tone="success">{notice}</Alert>}

      {/* Status filter tabs with real DB counts */}
      <div
        role="tablist"
        aria-label="Draft status filter"
        className="flex flex-wrap gap-1.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1.5"
      >
        {STATUS_TABS.map((tab) => {
          const active = status === tab.value;
          return (
            <button
              key={tab.value}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setStatus(tab.value)}
              className={cn(
                'inline-flex items-center gap-2 rounded-xl px-3.5 py-1.5 text-xs font-medium transition-colors',
                active
                  ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]',
              )}
            >
              <span>{tab.label}</span>
              <span className="rounded-full bg-[var(--bg-canvas)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--text-muted)]">
                {tabCount(tab.value)}
              </span>
            </button>
          );
        })}
      </div>

      {/* Search, platform filter, sort & layout toggle */}
      <section aria-label="Filter content drafts" className="surface-card rounded-2xl p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative flex-1 lg:max-w-sm">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
              aria-hidden="true"
            />
            <Input
              aria-label="Search drafts"
              placeholder="Search title, caption, or variant copy…"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="pl-9"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor="draft-platform-filter" className="sr-only">
              Filter by platform
            </label>
            <select
              id="draft-platform-filter"
              value={platform}
              onChange={(e) => setPlatform(e.target.value as Platform | 'ALL')}
              className="h-10 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-medium text-[var(--text-primary)]"
            >
              <option value="ALL">All platforms</option>
              {SUPPORTED_PLATFORMS.map((p) => (
                <option key={p} value={p}>
                  {PLATFORM_METADATA[p].name}
                </option>
              ))}
            </select>

            <label htmlFor="draft-sort-select" className="sr-only">
              Sort drafts
            </label>
            <select
              id="draft-sort-select"
              value={sort}
              onChange={(e) => setSort(e.target.value as SortOption)}
              className="h-10 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-medium text-[var(--text-primary)]"
            >
              <option value="updatedAt:desc">Updated (newest)</option>
              <option value="updatedAt:asc">Updated (oldest)</option>
              <option value="createdAt:desc">Created (newest)</option>
              <option value="createdAt:asc">Created (oldest)</option>
            </select>

            {hasFilters && (
              <Button variant="ghost" size="sm" onClick={resetFilters}>
                <X className="h-3.5 w-3.5" aria-hidden="true" />
                Clear
              </Button>
            )}

            <div
              role="group"
              aria-label="Draft layout"
              className="inline-flex rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-1"
            >
              <button
                type="button"
                aria-pressed={viewMode === 'grid'}
                onClick={() => setViewMode('grid')}
                className={cn(
                  'inline-flex h-8 w-8 items-center justify-center rounded-lg transition-colors',
                  viewMode === 'grid'
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]',
                )}
                aria-label="Card view"
              >
                <LayoutGrid className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-pressed={viewMode === 'list'}
                onClick={() => setViewMode('list')}
                className={cn(
                  'inline-flex h-8 w-8 items-center justify-center rounded-lg transition-colors',
                  viewMode === 'list'
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]',
                )}
                aria-label="Table view"
              >
                <List className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Draft Listing */}
      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Skeleton className="h-56 rounded-2xl" />
          <Skeleton className="h-56 rounded-2xl" />
          <Skeleton className="h-56 rounded-2xl" />
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon={<FileText className="h-6 w-6" aria-hidden="true" />}
          title={hasFilters ? 'No drafts match your filters' : 'No content drafts yet'}
          description={
            hasFilters
              ? 'Clear your search or filter selections to see all saved drafts.'
              : 'Create your first post draft to compose platform-specific captions, attach Phase 3 media, preview layouts, and track revisions.'
          }
          actions={
            <>
              {hasFilters && (
                <Button variant="secondary" size="sm" onClick={resetFilters}>
                  Clear filters
                </Button>
              )}
              <Link
                href="/drafts/new"
                className="inline-flex h-8 items-center justify-center gap-1.5 rounded-lg bg-[var(--accent)] px-3 text-xs font-medium text-[var(--accent-fg)]"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Create your first draft
              </Link>
            </>
          }
        />
      ) : viewMode === 'list' ? (
        <div className="surface-card overflow-hidden rounded-2xl">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] text-left text-sm">
              <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-xs font-medium uppercase tracking-wider text-[var(--text-muted)]">
                <tr>
                  <th className="px-5 py-3">Title</th>
                  <th className="px-5 py-3">Platforms</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3">Updated</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {items.map((post) => (
                  <tr key={post.id} className="hover:bg-[var(--bg-elevated)]/60">
                    <td className="px-5 py-3.5">
                      <Link
                        href={draftHref(post.id)}
                        className="font-medium text-[var(--text-primary)] hover:text-[var(--accent)]"
                      >
                        {post.title}
                      </Link>
                      <p className="mt-0.5 max-w-xs truncate text-xs text-[var(--text-muted)]">
                        {post.masterCaption || 'No master caption'}
                      </p>
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {post.platforms.length === 0 ? (
                          <span className="text-xs text-[var(--text-muted)]">None selected</span>
                        ) : (
                          post.platforms.map((p) => {
                            const approved = post.approvedPlatforms.includes(p);
                            return (
                              <span
                                key={p}
                                title={`${PLATFORM_METADATA[p].name}${approved ? ' (approved)' : ''}`}
                                className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-1.5 py-1"
                              >
                                <PlatformIcon platform={p} className="h-4 w-4 rounded" />
                                {approved && (
                                  <CheckCircle2
                                    className="h-3 w-3 text-[var(--success)]"
                                    aria-hidden="true"
                                  />
                                )}
                              </span>
                            );
                          })
                        )}
                      </div>
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-1.5">
                        <Badge tone={statusBadgeTone(post.status)}>
                          {statusDisplayLabel(post.status)}
                        </Badge>
                        <span className="font-mono text-[10px] text-[var(--text-muted)]">
                          v{post.currentRevision}
                        </span>
                      </div>
                    </td>
                    <td className="px-5 py-3.5 text-xs text-[var(--text-muted)]">
                      {formatDateTime(post.updatedAt)}
                    </td>
                    <td className="px-5 py-3.5">
                      {confirmDeleteId === post.id ? (
                        <div className="flex items-center justify-end gap-1.5">
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => setConfirmDeleteId(null)}
                          >
                            Cancel
                          </Button>
                          <Button
                            variant="danger"
                            size="sm"
                            disabled={busyId === post.id}
                            onClick={() => void handleDelete(post)}
                          >
                            Confirm
                          </Button>
                        </div>
                      ) : (
                        <div className="flex items-center justify-end gap-1">
                          <Link
                            href={draftHref(post.id)}
                            aria-label={`Edit ${post.title}`}
                            className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
                          >
                            <PenLine className="h-4 w-4" />
                          </Link>
                          <button
                            type="button"
                            aria-label={`Duplicate ${post.title}`}
                            disabled={busyId === post.id}
                            onClick={() => void handleDuplicate(post)}
                            className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
                          >
                            <Copy className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            aria-label={`Delete ${post.title}`}
                            disabled={busyId === post.id}
                            onClick={() => setConfirmDeleteId(post.id)}
                            className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:bg-rose-500/10 hover:text-[var(--danger)]"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((post) => (
            <article
              key={post.id}
              className="surface-card flex flex-col overflow-hidden rounded-2xl transition-colors hover:border-[var(--border-strong)]"
            >
              <button
                type="button"
                onClick={() => router.push(draftHref(post.id))}
                className="relative aspect-[16/9] w-full overflow-hidden border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-left"
              >
                {post.primaryThumbnailUrl && post.primaryMediaCategory === 'IMAGE' ? (
                  <img
                    src={post.primaryThumbnailUrl}
                    alt={post.title}
                    className="h-full w-full object-cover"
                  />
                ) : post.primaryMediaCategory === 'VIDEO' ? (
                  <div className="flex h-full flex-col items-center justify-center gap-1 text-[var(--text-muted)]">
                    <Film className="h-7 w-7" aria-hidden="true" />
                    <span className="text-[11px]">Video attached</span>
                  </div>
                ) : post.primaryMediaCategory === 'AUDIO' ? (
                  <div className="flex h-full flex-col items-center justify-center gap-1 text-[var(--text-muted)]">
                    <FileAudio className="h-7 w-7" aria-hidden="true" />
                    <span className="text-[11px]">Audio attached</span>
                  </div>
                ) : (
                  <div className="flex h-full flex-col items-center justify-center gap-1 text-[var(--text-muted)]">
                    <FileText className="h-7 w-7 opacity-50" aria-hidden="true" />
                    <span className="text-[11px]">Text draft</span>
                  </div>
                )}

                <div className="absolute left-2.5 top-2.5 flex items-center gap-1.5">
                  <Badge tone={statusBadgeTone(post.status)}>
                    {statusDisplayLabel(post.status)}
                  </Badge>
                  <Badge tone="neutral">v{post.currentRevision}</Badge>
                </div>
              </button>

              <div className="flex flex-1 flex-col gap-3 p-4">
                <div className="min-w-0 space-y-1">
                  <Link
                    href={draftHref(post.id)}
                    className="block truncate text-sm font-semibold text-[var(--text-primary)] hover:text-[var(--accent)]"
                  >
                    {post.title}
                  </Link>
                  <p className="line-clamp-2 text-xs leading-relaxed text-[var(--text-secondary)]">
                    {post.masterCaption || 'No master caption written yet.'}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {post.variantSummaries.length === 0 ? (
                    <span className="text-[11px] text-[var(--text-muted)]">No platforms yet</span>
                  ) : (
                    post.variantSummaries.map((vs) => (
                      <span
                        key={vs.platform}
                        title={`${PLATFORM_METADATA[vs.platform].name} — v${vs.currentRevision} (${vs.approvalStatus})`}
                        className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--text-secondary)]"
                      >
                        <PlatformIcon platform={vs.platform} className="h-3.5 w-3.5 rounded" />
                        <span>v{vs.currentRevision}</span>
                        {vs.approvalStatus === 'APPROVED' && (
                          <CheckCircle2
                            className="h-3 w-3 text-[var(--success)]"
                            aria-hidden="true"
                          />
                        )}
                      </span>
                    ))
                  )}
                </div>

                <div className="mt-auto border-t border-[var(--border-subtle)] pt-3">
                  {confirmDeleteId === post.id ? (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] text-[var(--danger)]">Delete draft?</span>
                      <div className="flex items-center gap-1.5">
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => setConfirmDeleteId(null)}
                        >
                          Cancel
                        </Button>
                        <Button
                          variant="danger"
                          size="sm"
                          disabled={busyId === post.id}
                          onClick={() => void handleDelete(post)}
                        >
                          Confirm
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] text-[var(--text-muted)]">
                        {formatDateTime(post.updatedAt)}
                      </span>
                      <div className="flex items-center gap-1">
                        <Link
                          href={draftHref(post.id)}
                          className="inline-flex h-7 items-center gap-1 rounded-lg bg-[var(--accent-soft)] px-2.5 text-[11px] font-medium text-[var(--accent)] hover:opacity-90"
                        >
                          <PenLine className="h-3 w-3" aria-hidden="true" />
                          Edit
                        </Link>
                        <button
                          type="button"
                          aria-label={`Duplicate ${post.title}`}
                          disabled={busyId === post.id}
                          onClick={() => void handleDuplicate(post)}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
                        >
                          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete ${post.title}`}
                          disabled={busyId === post.id}
                          onClick={() => setConfirmDeleteId(post.id)}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-[var(--danger)]"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
