'use client';

import {
  PLATFORM_METADATA,
  SUPPORTED_PLATFORMS,
  type BrandProfileDto,
  type Platform,
} from '@dxr/shared';
import { Eye, FileText, LayoutGrid, List, Lock, Palette, Search, X } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { PageHeader } from '@/components/page-header';
import { PlatformIcon } from '@/components/platform-icon';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/field';
import { SlidePanel } from '@/components/ui/slide-panel';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';
import {
  filterDrafts,
  PLATFORM_PREVIEW_SPECS,
  type DraftItem,
  type DraftStatusFilter,
  type ViewMode,
} from '@/lib/workspace-filters';

// Phase 2 implements UI only; draft persistence, AI generation, and publishing are not active yet.
const DRAFTS: DraftItem[] = [];

const STATUS_TABS: ReadonlyArray<{ value: DraftStatusFilter; label: string }> = [
  { value: 'ALL', label: 'All' },
  { value: 'IDEA', label: 'Idea' },
  { value: 'DRAFT', label: 'Draft' },
  { value: 'IN_REVIEW', label: 'In Review' },
  { value: 'READY', label: 'Ready' },
];

export default function DraftsPage() {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<DraftStatusFilter>('ALL');
  const [platform, setPlatform] = useState<Platform | 'ALL'>('ALL');
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewPlatform, setPreviewPlatform] = useState<Platform>('INSTAGRAM');
  const [brand, setBrand] = useState<BrandProfileDto | null>(null);

  useEffect(() => {
    let active = true;
    api
      .getBrand()
      .then((profile) => {
        if (active) setBrand(profile);
      })
      .catch(() => {
        if (active) setBrand(null);
      });
    return () => {
      active = false;
    };
  }, []);

  const filtered = useMemo(
    () => filterDrafts(DRAFTS, search, status, platform),
    [search, status, platform],
  );

  const hasFilters = search.trim().length > 0 || status !== 'ALL' || platform !== 'ALL';
  const activePreviewSpec =
    PLATFORM_PREVIEW_SPECS.find((s) => s.platform === previewPlatform) ??
    PLATFORM_PREVIEW_SPECS[0]!;

  function resetFilters() {
    setSearch('');
    setStatus('ALL');
    setPlatform('ALL');
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Content Drafts"
        description="Draft workspace and platform preview interface for DXR content planning."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="secondary" size="sm" onClick={() => setPreviewOpen(true)}>
              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
              Platform preview
            </Button>
            <Button variant="secondary" size="sm" disabled aria-disabled="true">
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              New draft (Coming later)
            </Button>
          </div>
        }
      />

      <Alert tone="info">
        Interface preview only — draft storage, AI content generation, approval workflows,
        scheduling, and publishing are not implemented in Phase 2.
      </Alert>

      {/* Status filter tabs */}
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
                0
              </span>
            </button>
          );
        })}
      </div>

      {/* Search, platform filter & Grid/Table toggle */}
      <section aria-label="Filter content drafts" className="surface-card rounded-2xl p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative flex-1 lg:max-w-sm">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
              aria-hidden="true"
            />
            <Input
              aria-label="Search drafts"
              placeholder="Search drafts by title or caption…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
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

      {/* Supported Platform Indicators Row */}
      <section
        aria-label="Supported draft channels"
        className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
      >
        {PLATFORM_PREVIEW_SPECS.map((spec) => (
          <button
            key={spec.platform}
            type="button"
            onClick={() => {
              setPreviewPlatform(spec.platform);
              setPreviewOpen(true);
            }}
            className="surface-card flex items-center gap-3 rounded-2xl p-3.5 text-left transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--bg-elevated)]"
          >
            <PlatformIcon platform={spec.platform} className="h-9 w-9" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-[var(--text-primary)]">
                {spec.label}
              </p>
              <p className="truncate text-[11px] text-[var(--text-muted)]">0 drafts · Preview</p>
            </div>
          </button>
        ))}
      </section>

      {/* Empty State / Table Header */}
      <section aria-label={`Drafts list (${viewMode} view)`} className="space-y-3">
        <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
          <span>
            Showing {filtered.length} drafts in{' '}
            <span className="font-medium text-[var(--text-secondary)]">
              {viewMode === 'grid' ? 'card' : 'table'}
            </span>{' '}
            view
          </span>
          <span>Status workflow: Idea → Draft → In Review → Ready</span>
        </div>

        {viewMode === 'list' ? (
          <div className="surface-card overflow-hidden rounded-2xl">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[600px] text-left text-sm">
                <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-xs font-medium uppercase tracking-wider text-[var(--text-muted)]">
                  <tr>
                    <th className="px-5 py-3">Title</th>
                    <th className="px-5 py-3">Platforms</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Updated</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td
                      colSpan={4}
                      className="px-5 py-12 text-center text-sm text-[var(--text-muted)]"
                    >
                      No content drafts stored yet. Draft persistence will be added in a future
                      phase.
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <EmptyState
            icon={<FileText className="h-6 w-6" aria-hidden="true" />}
            title={hasFilters ? 'No drafts match your filters' : 'No content drafts yet'}
            description={
              hasFilters
                ? 'Clear your search or filter selections to return to the default workspace.'
                : 'Use the platform preview panel to check aspect-ratio and caption guidance powered by your live DXR Brand Profile.'
            }
            actions={
              <>
                {hasFilters ? (
                  <Button variant="secondary" size="sm" onClick={resetFilters}>
                    Clear filters
                  </Button>
                ) : null}
                <Button variant="primary" size="sm" onClick={() => setPreviewOpen(true)}>
                  <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                  Open preview frame
                </Button>
                <Link
                  href="/brand"
                  className="inline-flex h-8 items-center justify-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                >
                  <Palette className="h-3.5 w-3.5" aria-hidden="true" />
                  Configure Brand Voice
                </Link>
              </>
            }
          />
        )}
      </section>

      {/* Multi-platform Preview Side Panel (powered by live BrandProfile from PostgreSQL) */}
      <SlidePanel
        open={previewOpen}
        title="Platform Content Preview"
        description="Layout template framed with your live DXR Brand Profile (no generated or mock post text)."
        onClose={() => setPreviewOpen(false)}
      >
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-2">
            {PLATFORM_PREVIEW_SPECS.map((spec) => (
              <button
                key={spec.platform}
                type="button"
                aria-pressed={previewPlatform === spec.platform}
                onClick={() => setPreviewPlatform(spec.platform)}
                className={cn(
                  'flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium transition-colors',
                  previewPlatform === spec.platform
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]',
                )}
              >
                <PlatformIcon platform={spec.platform} className="h-6 w-6 rounded-lg" />
                <span className="truncate">{spec.label}</span>
              </button>
            ))}
          </div>

          <div className="surface-card overflow-hidden rounded-2xl">
            <div className="flex items-center justify-between gap-3 border-b border-[var(--border-subtle)] px-4 py-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  className="h-8 w-8 shrink-0 rounded-full border border-[var(--border-subtle)]"
                  style={{ backgroundColor: brand?.brandColors?.primary ?? '#0F766E' }}
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-[var(--text-primary)]">
                    {brand?.brandName ?? 'DXR Studios'}
                  </p>
                  <p className="truncate text-[11px] text-[var(--text-muted)]">
                    {activePreviewSpec.label} · Not Connected
                  </p>
                </div>
              </div>
              <Badge tone="neutral">Template</Badge>
            </div>

            <div className="flex aspect-[4/3] items-center justify-center border-b border-dashed border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-6 text-center">
              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-[var(--text-primary)]">
                  Media Frame Placeholder
                </p>
                <p className="text-xs text-[var(--text-muted)]">{activePreviewSpec.aspectHint}</p>
              </div>
            </div>

            <div className="space-y-2 p-4 text-xs">
              <p className="font-semibold text-[var(--text-primary)]">
                {activePreviewSpec.primarySlotLabel}
              </p>
              <p className="text-[var(--text-secondary)]">{activePreviewSpec.captionGuidance}</p>
              <p className="border-t border-[var(--border-subtle)] pt-2.5 text-[var(--text-muted)]">
                Brand voice:{' '}
                <span className="font-medium text-[var(--text-secondary)]">
                  {brand?.defaultTone ?? 'Configure in Brand Profile'}
                </span>
              </p>
            </div>
          </div>

          <Alert tone="info">
            No draft data is saved yet. AI generation, approval workflows, and publishing remain
            explicitly excluded until later phases.
          </Alert>
        </div>
      </SlidePanel>
    </div>
  );
}
