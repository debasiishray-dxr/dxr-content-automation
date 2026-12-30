'use client';

import { PLATFORM_METADATA, SUPPORTED_PLATFORMS, type Platform } from '@dxr/shared';
import {
  FileAudio,
  Film,
  Image as ImageIcon,
  Images,
  Info,
  LayoutGrid,
  List,
  Lock,
  Search,
  UploadCloud,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { PageHeader } from '@/components/page-header';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/field';
import { SlidePanel } from '@/components/ui/slide-panel';
import { cn } from '@/lib/utils';
import {
  filterMediaAssets,
  type MediaAssetItem,
  type MediaTypeFilter,
  type ViewMode,
} from '@/lib/workspace-filters';

// Phase 2 implements UI only; no upload or storage engine exists yet.
const MEDIA_ASSETS: MediaAssetItem[] = [];

const MEDIA_TYPE_OPTIONS: ReadonlyArray<{ value: MediaTypeFilter; label: string }> = [
  { value: 'ALL', label: 'All media' },
  { value: 'IMAGE', label: 'Images' },
  { value: 'VIDEO', label: 'Videos' },
  { value: 'AUDIO', label: 'Audio' },
];

export default function MediaLibraryPage() {
  const [search, setSearch] = useState('');
  const [mediaType, setMediaType] = useState<MediaTypeFilter>('ALL');
  const [platform, setPlatform] = useState<Platform | 'ALL'>('ALL');
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [detailOpen, setDetailOpen] = useState(false);

  const filtered = useMemo(
    () => filterMediaAssets(MEDIA_ASSETS, search, mediaType, platform),
    [search, mediaType, platform],
  );

  const hasFilters = search.trim().length > 0 || mediaType !== 'ALL' || platform !== 'ALL';

  function resetFilters() {
    setSearch('');
    setMediaType('ALL');
    setPlatform('ALL');
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Media Library"
        description="Organize visuals, reels, shorts, and audio assets for DXR channels."
        actions={
          <div className="flex items-center gap-2">
            <Badge tone="neutral">0 Assets</Badge>
            <Button variant="secondary" size="sm" onClick={() => setDetailOpen(true)}>
              <Info className="h-3.5 w-3.5" aria-hidden="true" />
              Detail panel preview
            </Button>
          </div>
        }
      />

      <Alert tone="info">
        Interface preview only — file uploads, object storage, and FFmpeg media processing are not
        active in Phase 2. No files are uploaded or stored from this screen yet.
      </Alert>

      {/* Upload Area UI (explicitly disabled — no fake upload progress) */}
      <section
        aria-label="Media upload area (unavailable in Phase 2)"
        className="surface-card rounded-2xl border-dashed border-[var(--border-strong)] p-6 sm:p-8"
      >
        <div className="flex flex-col items-center justify-center gap-4 text-center sm:flex-row sm:justify-between sm:text-left">
          <div className="flex flex-col items-center gap-4 sm:flex-row">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--accent)]">
              <UploadCloud className="h-6 w-6" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <h2 className="text-base font-semibold tracking-tight text-[var(--text-primary)]">
                Upload Area
              </h2>
              <p className="max-w-xl text-sm text-[var(--text-secondary)]">
                Planned support for images (PNG, JPG, WebP), short-form video (MP4, MOV), and audio
                clips (MP3, WAV) prepared for Instagram, Facebook, YouTube, and WhatsApp Channel.
              </p>
            </div>
          </div>

          <div className="flex flex-col items-center gap-1.5 sm:items-end shrink-0">
            <Button variant="secondary" size="sm" disabled aria-disabled="true">
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              Select files (Coming later)
            </Button>
            <span className="text-[11px] font-mono text-[var(--text-muted)]">
              Storage engine not enabled
            </span>
          </div>
        </div>

        <div className="mt-5 grid gap-2.5 border-t border-[var(--border-subtle)] pt-4 sm:grid-cols-3">
          {[
            { icon: ImageIcon, label: 'Images', detail: 'Feed posts, carousels, thumbnails' },
            { icon: Film, label: 'Videos', detail: 'Reels, Shorts, widescreen uploads' },
            { icon: FileAudio, label: 'Audio', detail: 'Music snippets & studio previews' },
          ].map((kind) => {
            const Icon = kind.icon;
            return (
              <div
                key={kind.label}
                className="flex items-center gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2.5"
              >
                <Icon className="h-4 w-4 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[var(--text-primary)]">{kind.label}</p>
                  <p className="truncate text-[11px] text-[var(--text-muted)]">{kind.detail}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Toolbar: Search, Filters & Grid/List View Toggle */}
      <section aria-label="Filter media assets" className="surface-card rounded-2xl p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative flex-1 lg:max-w-sm">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
              aria-hidden="true"
            />
            <Input
              aria-label="Search media assets"
              placeholder="Search assets by filename…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor="media-type-filter" className="sr-only">
              Filter by media type
            </label>
            <select
              id="media-type-filter"
              value={mediaType}
              onChange={(e) => setMediaType(e.target.value as MediaTypeFilter)}
              className="h-10 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-medium text-[var(--text-primary)]"
            >
              {MEDIA_TYPE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>

            <label htmlFor="media-platform-filter" className="sr-only">
              Filter by target platform
            </label>
            <select
              id="media-platform-filter"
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
              aria-label="View layout"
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
                aria-label="Grid view"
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
                aria-label="List view"
              >
                <List className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Grid/List Container — Always honest EmptyState while storage engine is disabled */}
      <section aria-label={`Media assets (${viewMode} view)`}>
        <div className="mb-3 flex items-center justify-between text-xs text-[var(--text-muted)]">
          <span>
            Showing {filtered.length} assets in{' '}
            <span className="font-medium text-[var(--text-secondary)]">{viewMode}</span> view
          </span>
          {hasFilters ? <span>Filters active</span> : null}
        </div>

        <EmptyState
          icon={<Images className="h-6 w-6" aria-hidden="true" />}
          title={
            hasFilters ? 'No assets match your current filters' : 'Your media library is empty'
          }
          description={
            hasFilters
              ? 'No media assets are currently stored. Clear filters to return to the default library view.'
              : 'When the upload and storage engine is implemented in a future phase, your images, videos, and audio files will appear here with automatic metadata inspection.'
          }
          actions={
            <>
              {hasFilters ? (
                <Button variant="secondary" size="sm" onClick={resetFilters}>
                  Clear filters
                </Button>
              ) : null}
              <Button variant="secondary" size="sm" onClick={() => setDetailOpen(true)}>
                Inspect detail panel
              </Button>
            </>
          }
        />
      </section>

      {/* Media Detail Side Panel */}
      <SlidePanel
        open={detailOpen}
        title="Media Asset Details"
        description="Metadata panel layout prepared for future asset storage."
        onClose={() => setDetailOpen(false)}
      >
        <div className="space-y-6">
          <div className="flex aspect-video w-full flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-elevated)] text-center">
            <Images className="mb-2 h-8 w-8 text-[var(--text-muted)]" aria-hidden="true" />
            <p className="text-sm font-medium text-[var(--text-primary)]">No asset selected</p>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Preview renders here once media storage is enabled.
            </p>
          </div>

          <dl className="grid grid-cols-2 gap-4 border-t border-[var(--border-subtle)] pt-5 text-xs">
            <div>
              <dt className="text-[var(--text-muted)]">Filename</dt>
              <dd className="mt-1 font-mono text-[var(--text-primary)]">—</dd>
            </div>
            <div>
              <dt className="text-[var(--text-muted)]">Media Type</dt>
              <dd className="mt-1 text-[var(--text-primary)]">—</dd>
            </div>
            <div>
              <dt className="text-[var(--text-muted)]">Dimensions / Duration</dt>
              <dd className="mt-1 text-[var(--text-primary)]">—</dd>
            </div>
            <div>
              <dt className="text-[var(--text-muted)]">File Size</dt>
              <dd className="mt-1 text-[var(--text-primary)]">—</dd>
            </div>
            <div>
              <dt className="text-[var(--text-muted)]">Processing Status</dt>
              <dd className="mt-1">
                <Badge tone="neutral">Not Enabled</Badge>
              </dd>
            </div>
            <div>
              <dt className="text-[var(--text-muted)]">Uploaded At</dt>
              <dd className="mt-1 text-[var(--text-primary)]">—</dd>
            </div>
            <div className="col-span-2">
              <dt className="text-[var(--text-muted)]">Target Platforms</dt>
              <dd className="mt-1.5 flex flex-wrap gap-1.5">
                {SUPPORTED_PLATFORMS.map((p) => (
                  <Badge key={p} tone="neutral">
                    {PLATFORM_METADATA[p].name}
                  </Badge>
                ))}
              </dd>
            </div>
          </dl>

          <Alert tone="info">
            Media processing (FFmpeg transcoding, thumbnail generation, and cloud storage) is
            explicitly deferred to a later phase.
          </Alert>
        </div>
      </SlidePanel>
    </div>
  );
}
