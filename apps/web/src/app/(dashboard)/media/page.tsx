'use client';

import {
  ACCEPTED_MEDIA_INPUT_ATTR,
  MEDIA_MAX_FILE_SIZE_BYTES,
  type MediaAssetDto,
  type MediaCategory,
  type MediaListResponse,
} from '@dxr/shared';
import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  FileAudio,
  Film,
  Image as ImageIcon,
  Images,
  LayoutGrid,
  List,
  Loader2,
  RefreshCw,
  Search,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import { PageHeader } from '@/components/page-header';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/field';
import { Skeleton } from '@/components/ui/skeleton';
import { SlidePanel } from '@/components/ui/slide-panel';
import { api, ApiError, uploadMediaFile } from '@/lib/api';
import { IS_DEMO_MODE } from '@/lib/demo-mode';
import { cn, formatBytes, formatDateTime } from '@/lib/utils';
import type { MediaTypeFilter, ViewMode } from '@/lib/workspace-filters';

interface UploadQueueItem {
  localId: string;
  filename: string;
  size: number;
  progress: number;
  status: 'uploading' | 'success' | 'duplicate' | 'error' | 'cancelled';
  message?: string;
  cancel?: () => void;
}

const MEDIA_TYPE_OPTIONS: ReadonlyArray<{ value: MediaTypeFilter; label: string }> = [
  { value: 'ALL', label: 'All media' },
  { value: 'IMAGE', label: 'Images' },
  { value: 'VIDEO', label: 'Videos' },
  { value: 'AUDIO', label: 'Audio' },
];

function CategoryIcon({ category, className }: { category: MediaCategory; className?: string }) {
  if (category === 'VIDEO') return <Film className={className} aria-hidden="true" />;
  if (category === 'AUDIO') return <FileAudio className={className} aria-hidden="true" />;
  return <ImageIcon className={className} aria-hidden="true" />;
}

export default function MediaLibraryPage() {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [data, setData] = useState<MediaListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [mediaType, setMediaType] = useState<MediaTypeFilter>('ALL');
  const [page, setPage] = useState(1);
  const [viewMode, setViewMode] = useState<ViewMode>('grid');

  const [isDragging, setIsDragging] = useState(false);
  const [uploads, setUploads] = useState<UploadQueueItem[]>([]);

  const [selected, setSelected] = useState<MediaAssetDto | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setPage(1);
      setSearchQuery(searchInput.trim());
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const loadMedia = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.listMedia({
        page,
        limit: 24,
        category: mediaType === 'ALL' ? undefined : mediaType,
        search: searchQuery || undefined,
      });
      setData(res);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load media library.');
    } finally {
      setLoading(false);
    }
  }, [page, mediaType, searchQuery]);

  useEffect(() => {
    void loadMedia();
  }, [loadMedia]);

  function startUploads(fileList: FileList | File[]) {
    const files = Array.from(fileList);
    if (files.length === 0) return;

    setNotice(null);
    let completedAny = false;

    const tasks = files.map(async (file) => {
      const localId = `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;

      // Client-side early guard for huge files (server remains authoritative).
      if (file.size > MEDIA_MAX_FILE_SIZE_BYTES.VIDEO) {
        setUploads((prev) => [
          {
            localId,
            filename: file.name,
            size: file.size,
            progress: 0,
            status: 'error',
            message: 'File exceeds the maximum allowed upload size (100 MB).',
          },
          ...prev,
        ]);
        return;
      }

      const handle = uploadMediaFile(file, (percent) => {
        setUploads((prev) =>
          prev.map((item) => (item.localId === localId ? { ...item, progress: percent } : item)),
        );
      });

      setUploads((prev) => [
        {
          localId,
          filename: file.name,
          size: file.size,
          progress: 0,
          status: 'uploading',
          cancel: handle.cancel,
        },
        ...prev,
      ]);

      try {
        const asset = await handle.promise;
        completedAny = true;
        setUploads((prev) =>
          prev.map((item) =>
            item.localId === localId
              ? {
                  ...item,
                  progress: 100,
                  status: 'success',
                  message: `Uploaded (${asset.metadata?.detectedFormat ?? asset.category})`,
                  cancel: undefined,
                }
              : item,
          ),
        );
      } catch (err) {
        if (err instanceof ApiError && err.statusCode === -1) {
          setUploads((prev) =>
            prev.map((item) =>
              item.localId === localId
                ? { ...item, status: 'cancelled', message: 'Upload cancelled.', cancel: undefined }
                : item,
            ),
          );
        } else if (err instanceof ApiError && err.statusCode === 409) {
          setUploads((prev) =>
            prev.map((item) =>
              item.localId === localId
                ? { ...item, status: 'duplicate', message: err.message, cancel: undefined }
                : item,
            ),
          );
        } else {
          setUploads((prev) =>
            prev.map((item) =>
              item.localId === localId
                ? {
                    ...item,
                    status: 'error',
                    message: err instanceof ApiError ? err.message : 'Upload failed.',
                    cancel: undefined,
                  }
                : item,
            ),
          );
        }
      }
    });

    void Promise.allSettled(tasks).then(() => {
      if (completedAny) {
        setPage(1);
        void loadMedia();
      }
    });
  }

  function handleFileInputChange(event: ChangeEvent<HTMLInputElement>) {
    if (event.target.files) {
      startUploads(event.target.files);
      event.target.value = '';
    }
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setIsDragging(false);
    if (event.dataTransfer.files) {
      startUploads(event.dataTransfer.files);
    }
  }

  function dismissUploadItem(localId: string) {
    setUploads((prev) => prev.filter((item) => item.localId !== localId));
  }

  function clearFinishedUploads() {
    setUploads((prev) => prev.filter((item) => item.status === 'uploading'));
  }

  function openDetail(asset: MediaAssetDto) {
    setSelected(asset);
    setConfirmDelete(false);
    setDeleteError(null);
  }

  async function handleDeleteConfirmed() {
    if (!selected) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await api.deleteMedia(selected.id);
      const removedName = selected.originalFilename;
      setSelected(null);
      setConfirmDelete(false);
      setNotice(`Deleted "${removedName}" from PostgreSQL and local media storage.`);
      await loadMedia();
    } catch (err) {
      setDeleteError(err instanceof ApiError ? err.message : 'Unable to delete media asset.');
    } finally {
      setDeleting(false);
    }
  }

  function resetFilters() {
    setSearchInput('');
    setSearchQuery('');
    setMediaType('ALL');
    setPage(1);
  }

  const hasFilters = searchQuery.length > 0 || mediaType !== 'ALL';
  const items = data?.items ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Media Library"
        description="Upload, validate, preview, and manage DXR image, video, and audio assets."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="neutral">
              {data
                ? `${data.summary.totalCount} ${data.summary.totalCount === 1 ? 'Asset' : 'Assets'}`
                : 'Loading…'}
            </Badge>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void loadMedia()}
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

      {error && (
        <Alert tone="danger">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <span>{error}</span>
            <Button variant="secondary" size="sm" onClick={() => void loadMedia()}>
              Retry
            </Button>
          </div>
        </Alert>
      )}
      {notice && <Alert tone="success">{notice}</Alert>}

      {/* Drag-and-drop & Mobile File Picker Upload Area */}
      <section aria-label="Upload media files">
        {IS_DEMO_MODE ? (
          <Alert tone="warning">
            Real file uploads and deletions are disabled in the public static demo preview. You can
            browse, search, filter, and preview the labelled sample assets below.
          </Alert>
        ) : (
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            className={cn(
              'surface-card rounded-2xl border-dashed p-6 transition-colors sm:p-7',
              isDragging
                ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                : 'border-[var(--border-strong)]',
            )}
          >
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept={ACCEPTED_MEDIA_INPUT_ATTR}
              onChange={handleFileInputChange}
              className="sr-only"
              aria-label="Choose media files to upload"
            />

            <div className="flex flex-col items-center justify-between gap-4 text-center sm:flex-row sm:text-left">
              <div className="flex flex-col items-center gap-4 sm:flex-row">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--accent)]">
                  <UploadCloud className="h-6 w-6" aria-hidden="true" />
                </div>
                <div className="space-y-1">
                  <h2 className="text-base font-semibold tracking-tight text-[var(--text-primary)]">
                    Drag & drop files, or select from your device
                  </h2>
                  <p className="max-w-xl text-xs leading-relaxed text-[var(--text-secondary)]">
                    Images (JPEG, PNG, WebP, GIF ≤ 20 MB) · Audio (MP3, WAV, M4A, AAC, OGG, FLAC ≤
                    50 MB) · Video (MP4, WebM, MOV ≤ 100 MB). Verified via binary file signatures
                    and deduplicated with SHA-256.
                  </p>
                </div>
              </div>

              <Button
                variant="primary"
                size="md"
                onClick={() => fileInputRef.current?.click()}
                className="shrink-0"
              >
                <UploadCloud className="h-4 w-4" aria-hidden="true" />
                Upload files
              </Button>
            </div>
          </div>
        )}
      </section>

      {/* Active & Recent Upload Queue */}
      {uploads.length > 0 && (
        <section aria-label="Upload queue" className="surface-card rounded-2xl p-4 sm:p-5">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Uploads ({uploads.length})
            </h2>
            {uploads.some((item) => item.status !== 'uploading') && (
              <Button variant="ghost" size="sm" onClick={clearFinishedUploads}>
                Clear finished
              </Button>
            )}
          </div>
          <ul className="space-y-2.5">
            {uploads.map((item) => (
              <li
                key={item.localId}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2.5"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    {item.status === 'uploading' && (
                      <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[var(--accent)]" />
                    )}
                    {item.status === 'success' && (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--success)]" />
                    )}
                    {item.status === 'duplicate' && (
                      <Copy className="h-4 w-4 shrink-0 text-[var(--warning)]" />
                    )}
                    {(item.status === 'error' || item.status === 'cancelled') && (
                      <AlertCircle className="h-4 w-4 shrink-0 text-[var(--danger)]" />
                    )}
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-[var(--text-primary)]">
                        {item.filename}
                      </p>
                      <p className="truncate text-xs text-[var(--text-muted)]">
                        {formatBytes(item.size)}
                        {item.message ? ` · ${item.message}` : ''}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {item.status === 'uploading' && (
                      <>
                        <span className="font-mono text-xs text-[var(--text-secondary)]">
                          {item.progress}%
                        </span>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => item.cancel?.()}
                          aria-label={`Cancel upload of ${item.filename}`}
                        >
                          Cancel
                        </Button>
                      </>
                    )}
                    {item.status !== 'uploading' && (
                      <button
                        type="button"
                        onClick={() => dismissUploadItem(item.localId)}
                        aria-label={`Dismiss ${item.filename}`}
                        className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>

                {item.status === 'uploading' && (
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                    <div
                      className="h-full rounded-full bg-[var(--accent)] transition-all"
                      style={{ width: `${item.progress}%` }}
                    />
                  </div>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Real Storage Summary Strip */}
      {data && (
        <section aria-label="Library summary" className="grid gap-3 grid-cols-2 lg:grid-cols-4">
          <div className="surface-card rounded-2xl p-4">
            <p className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
              Total Stored
            </p>
            <p className="mt-1 text-lg font-semibold text-[var(--text-primary)]">
              {formatBytes(data.summary.totalBytes)}
            </p>
          </div>
          <div className="surface-card rounded-2xl p-4">
            <p className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
              Images
            </p>
            <p className="mt-1 text-lg font-semibold text-[var(--text-primary)]">
              {data.summary.imageCount}
            </p>
          </div>
          <div className="surface-card rounded-2xl p-4">
            <p className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
              Videos
            </p>
            <p className="mt-1 text-lg font-semibold text-[var(--text-primary)]">
              {data.summary.videoCount}
            </p>
          </div>
          <div className="surface-card rounded-2xl p-4">
            <p className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
              Audio
            </p>
            <p className="mt-1 text-lg font-semibold text-[var(--text-primary)]">
              {data.summary.audioCount}
            </p>
          </div>
        </section>
      )}

      {/* Search, Category Filter & Grid/List Switcher */}
      <section aria-label="Filter media assets" className="surface-card rounded-2xl p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 sm:max-w-sm">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
              aria-hidden="true"
            />
            <Input
              aria-label="Search media assets"
              placeholder="Search by filename…"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="pl-9"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor="media-type-filter" className="sr-only">
              Filter by media category
            </label>
            <select
              id="media-type-filter"
              value={mediaType}
              onChange={(e) => {
                setPage(1);
                setMediaType(e.target.value as MediaTypeFilter);
              }}
              className="h-10 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-medium text-[var(--text-primary)]"
            >
              {MEDIA_TYPE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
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

      {/* Media Grid / List / Empty / Loading */}
      <section aria-label={`Media assets (${viewMode} view)`} className="space-y-4">
        {loading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            <Skeleton className="h-56 rounded-2xl" />
            <Skeleton className="h-56 rounded-2xl" />
            <Skeleton className="h-56 rounded-2xl" />
            <Skeleton className="h-56 rounded-2xl" />
          </div>
        ) : items.length === 0 ? (
          <EmptyState
            icon={<Images className="h-6 w-6" aria-hidden="true" />}
            title={
              hasFilters ? 'No media assets match your filters' : 'Your media library is empty'
            }
            description={
              hasFilters
                ? 'Try clearing your search or category filter to view all uploaded assets.'
                : 'Upload your first image, video, or audio file using the upload area above.'
            }
            actions={
              hasFilters ? (
                <Button variant="secondary" size="sm" onClick={resetFilters}>
                  Clear filters
                </Button>
              ) : (
                <Button variant="primary" size="sm" onClick={() => fileInputRef.current?.click()}>
                  <UploadCloud className="h-3.5 w-3.5" aria-hidden="true" />
                  Upload files
                </Button>
              )
            }
          />
        ) : viewMode === 'grid' ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {items.map((asset) => (
              <button
                key={asset.id}
                type="button"
                onClick={() => openDetail(asset)}
                className="surface-card group flex flex-col overflow-hidden rounded-2xl text-left transition-all hover:border-[var(--border-strong)]"
              >
                <div className="relative flex aspect-[4/3] w-full items-center justify-center overflow-hidden bg-[var(--bg-elevated)]">
                  {asset.category === 'IMAGE' ? (
                    <img
                      src={asset.previewUrl}
                      alt={asset.originalFilename}
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  ) : (
                    <div className="flex flex-col items-center gap-2 text-[var(--text-muted)]">
                      <CategoryIcon category={asset.category} className="h-8 w-8" />
                      <span className="font-mono text-[11px] uppercase">
                        {asset.metadata?.detectedFormat ?? asset.category}
                      </span>
                    </div>
                  )}
                  <div className="absolute right-2.5 top-2.5">
                    <Badge tone="neutral">{asset.category}</Badge>
                  </div>
                </div>
                <div className="space-y-1 p-3.5">
                  <p className="truncate text-sm font-medium text-[var(--text-primary)]">
                    {asset.originalFilename}
                  </p>
                  <p className="flex items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
                    <span className="font-mono">{formatBytes(asset.fileSize)}</span>
                    <span>
                      {asset.metadata?.width && asset.metadata?.height
                        ? `${asset.metadata.width}×${asset.metadata.height}`
                        : (asset.metadata?.detectedFormat ?? '')}
                    </span>
                  </p>
                </div>
              </button>
            ))}
          </div>
        ) : (
          <div className="surface-card overflow-hidden rounded-2xl">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-xs font-medium uppercase tracking-wider text-[var(--text-muted)]">
                  <tr>
                    <th className="px-5 py-3">File</th>
                    <th className="px-5 py-3">Category</th>
                    <th className="px-5 py-3">Format</th>
                    <th className="px-5 py-3">Size</th>
                    <th className="px-5 py-3 text-right">Uploaded</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {items.map((asset) => (
                    <tr
                      key={asset.id}
                      onClick={() => openDetail(asset)}
                      className="cursor-pointer transition-colors hover:bg-[var(--bg-subtle)]/60"
                    >
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-muted)]">
                            {asset.category === 'IMAGE' ? (
                              <img
                                src={asset.previewUrl}
                                alt=""
                                loading="lazy"
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <CategoryIcon category={asset.category} className="h-4 w-4" />
                            )}
                          </div>
                          <span className="truncate font-medium text-[var(--text-primary)]">
                            {asset.originalFilename}
                          </span>
                        </div>
                      </td>
                      <td className="px-5 py-3">
                        <Badge tone="neutral">{asset.category}</Badge>
                      </td>
                      <td className="px-5 py-3 font-mono text-xs text-[var(--text-secondary)]">
                        {asset.metadata?.detectedFormat ?? asset.mimeType}
                      </td>
                      <td className="px-5 py-3 font-mono text-xs text-[var(--text-secondary)]">
                        {formatBytes(asset.fileSize)}
                      </td>
                      <td className="px-5 py-3 text-right font-mono text-xs text-[var(--text-muted)]">
                        {formatDateTime(asset.createdAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Pagination */}
        {data && data.pagination.totalPages > 1 && (
          <div className="flex flex-col gap-3 pt-2 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-[var(--text-muted)]">
              Page {data.pagination.page} of {data.pagination.totalPages} ({data.pagination.total}{' '}
              total {data.pagination.total === 1 ? 'asset' : 'assets'})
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
      </section>

      {/* Media Detail & Authenticated Preview SlidePanel */}
      <SlidePanel
        open={selected !== null}
        title={selected?.originalFilename ?? 'Media Details'}
        description="Authenticated preview and validated file metadata."
        onClose={() => {
          setSelected(null);
          setConfirmDelete(false);
          setDeleteError(null);
        }}
      >
        {selected && (
          <div className="space-y-6">
            <div className="overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]">
              {selected.category === 'IMAGE' && (
                <img
                  src={selected.previewUrl}
                  alt={selected.originalFilename}
                  className="max-h-80 w-full object-contain bg-black/20"
                />
              )}
              {selected.category === 'VIDEO' && (
                <video
                  src={selected.previewUrl}
                  controls
                  preload="metadata"
                  className="max-h-80 w-full bg-black"
                />
              )}
              {selected.category === 'AUDIO' && (
                <div className="space-y-3 p-6 text-center">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--accent)]">
                    <FileAudio className="h-6 w-6" aria-hidden="true" />
                  </div>
                  <p className="truncate text-sm font-medium text-[var(--text-primary)]">
                    {selected.originalFilename}
                  </p>
                  <audio src={selected.previewUrl} controls preload="metadata" className="w-full" />
                </div>
              )}
            </div>

            <dl className="grid grid-cols-2 gap-4 border-t border-[var(--border-subtle)] pt-5 text-xs">
              <div className="col-span-2">
                <dt className="text-[var(--text-muted)]">Original Filename</dt>
                <dd className="mt-1 break-all font-medium text-[var(--text-primary)]">
                  {selected.originalFilename}
                </dd>
              </div>
              <div>
                <dt className="text-[var(--text-muted)]">Category</dt>
                <dd className="mt-1">
                  <Badge tone="neutral">{selected.category}</Badge>
                </dd>
              </div>
              <div>
                <dt className="text-[var(--text-muted)]">Processing Status</dt>
                <dd className="mt-1">
                  <Badge tone="success">{selected.processingStatus}</Badge>
                </dd>
              </div>
              <div>
                <dt className="text-[var(--text-muted)]">MIME Type</dt>
                <dd className="mt-1 font-mono text-[var(--text-primary)]">{selected.mimeType}</dd>
              </div>
              <div>
                <dt className="text-[var(--text-muted)]">File Size</dt>
                <dd className="mt-1 font-mono text-[var(--text-primary)]">
                  {formatBytes(selected.fileSize)}
                </dd>
              </div>
              <div>
                <dt className="text-[var(--text-muted)]">Dimensions</dt>
                <dd className="mt-1 font-mono text-[var(--text-primary)]">
                  {selected.metadata?.width && selected.metadata?.height
                    ? `${selected.metadata.width} × ${selected.metadata.height} px`
                    : '—'}
                </dd>
              </div>
              <div>
                <dt className="text-[var(--text-muted)]">Duration</dt>
                <dd className="mt-1 font-mono text-[var(--text-primary)]">
                  {selected.metadata?.durationSeconds != null
                    ? `${selected.metadata.durationSeconds.toFixed(1)} s`
                    : 'Not analyzed'}
                </dd>
              </div>
              <div className="col-span-2">
                <dt className="text-[var(--text-muted)]">SHA-256 Digest</dt>
                <dd className="mt-1 break-all font-mono text-[11px] text-[var(--text-secondary)]">
                  {selected.sha256Hash}
                </dd>
              </div>
              <div className="col-span-2">
                <dt className="text-[var(--text-muted)]">Uploaded At</dt>
                <dd className="mt-1 font-mono text-[var(--text-primary)]">
                  {formatDateTime(selected.createdAt)}
                </dd>
              </div>
            </dl>

            <Alert tone="info">
              Stored securely in local filesystem storage outside the public web root. FFmpeg
              transcoding and S3-compatible cloud storage are deferred to later phases.
            </Alert>

            {deleteError && <Alert tone="danger">{deleteError}</Alert>}

            <div className="border-t border-[var(--border-subtle)] pt-5">
              {!confirmDelete ? (
                <Button
                  variant="danger"
                  size="sm"
                  className="w-full"
                  onClick={() => setConfirmDelete(true)}
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                  Delete asset
                </Button>
              ) : (
                <div className="space-y-3 rounded-xl border border-red-500/30 bg-[var(--danger-soft)] p-4">
                  <p className="text-xs font-medium text-[var(--danger)]">
                    Permanently delete &ldquo;{selected.originalFilename}&rdquo; from PostgreSQL and
                    local storage?
                  </p>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="danger"
                      size="sm"
                      disabled={deleting}
                      onClick={() => void handleDeleteConfirmed()}
                    >
                      {deleting ? (
                        <>
                          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                          Deleting…
                        </>
                      ) : (
                        'Confirm delete'
                      )}
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={deleting}
                      onClick={() => setConfirmDelete(false)}
                    >
                      Cancel
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </SlidePanel>
    </div>
  );
}
