'use client';

import type { MediaAssetDto, MediaCategory } from '@dxr/shared';
import { Check, FileAudio, Film, Images, Loader2, Search } from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/field';
import { SlidePanel } from '@/components/ui/slide-panel';
import { api, ApiError } from '@/lib/api';
import { cn, formatBytes } from '@/lib/utils';

export interface MediaPickerPanelProps {
  open: boolean;
  title: string;
  description: string;
  selectedIds: string[];
  allowedCategories?: readonly MediaCategory[];
  maxSelection?: number;
  onClose: () => void;
  onConfirm: (assets: MediaAssetDto[]) => void;
}

export function MediaPickerPanel({
  open,
  title,
  description,
  selectedIds,
  allowedCategories,
  maxSelection = 10,
  onClose,
  onConfirm,
}: MediaPickerPanelProps) {
  const [items, setItems] = useState<MediaAssetDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<MediaCategory | 'ALL'>('ALL');
  const [pickedIds, setPickedIds] = useState<string[]>(selectedIds);
  const [knownAssets, setKnownAssets] = useState<Record<string, MediaAssetDto>>({});

  useEffect(() => {
    if (open) {
      setPickedIds(selectedIds);
      setError(null);
    }
  }, [open, selectedIds]);

  const fetchMedia = useCallback(async () => {
    if (!open) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.listMedia({
        page: 1,
        limit: 60,
        category: categoryFilter === 'ALL' ? undefined : categoryFilter,
        search: search.trim() || undefined,
      });
      setItems(res.items);
      setKnownAssets((prev) => {
        const next = { ...prev };
        for (const item of res.items) {
          next[item.id] = item;
        }
        return next;
      });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load media library.');
    } finally {
      setLoading(false);
    }
  }, [open, categoryFilter, search]);

  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => {
      void fetchMedia();
    }, 180);
    return () => window.clearTimeout(timer);
  }, [open, fetchMedia]);

  function toggle(asset: MediaAssetDto) {
    const disallowed = allowedCategories && !allowedCategories.includes(asset.category);
    if (disallowed) return;

    setPickedIds((prev) => {
      if (prev.includes(asset.id)) {
        return prev.filter((id) => id !== asset.id);
      }
      if (prev.length >= maxSelection) {
        return prev;
      }
      return [...prev, asset.id];
    });
  }

  function handleConfirm() {
    const resolved = pickedIds
      .map((id) => knownAssets[id])
      .filter((item): item is MediaAssetDto => Boolean(item));
    onConfirm(resolved);
    onClose();
  }

  return (
    <SlidePanel open={open} title={title} description={description} onClose={onClose}>
      <div className="space-y-4">
        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]"
              aria-hidden="true"
            />
            <Input
              aria-label="Search media library"
              placeholder="Search uploaded files…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-9 pl-8 text-xs"
            />
          </div>
          <select
            aria-label="Filter media type"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as MediaCategory | 'ALL')}
            className="h-9 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-medium text-[var(--text-primary)]"
          >
            <option value="ALL">All types</option>
            <option value="IMAGE">Images</option>
            <option value="VIDEO">Videos</option>
            <option value="AUDIO">Audio</option>
          </select>
        </div>

        <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
          <span>
            Selected <strong className="text-[var(--text-primary)]">{pickedIds.length}</strong> /{' '}
            {maxSelection}
          </span>
          {allowedCategories && <span>Allowed: {allowedCategories.join(', ')}</span>}
        </div>

        {error && <Alert tone="danger">{error}</Alert>}

        {loading ? (
          <div className="flex items-center justify-center py-12 text-xs text-[var(--text-muted)]">
            <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
            Loading uploaded media…
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-8 text-center">
            <Images className="mx-auto h-7 w-7 text-[var(--text-muted)]" aria-hidden="true" />
            <p className="mt-2 text-sm font-medium text-[var(--text-primary)]">
              No matching media assets
            </p>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Upload images, videos, or audio in the Media Library first.
            </p>
            <Link
              href="/media"
              className="mt-4 inline-flex h-8 items-center justify-center rounded-lg bg-[var(--accent)] px-3 text-xs font-medium text-[var(--accent-fg)]"
            >
              Open Media Library
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2.5">
            {items.map((asset) => {
              const orderIndex = pickedIds.indexOf(asset.id);
              const isSelected = orderIndex !== -1;
              const disallowed = Boolean(
                allowedCategories && !allowedCategories.includes(asset.category),
              );
              const atCap = !isSelected && pickedIds.length >= maxSelection;

              return (
                <button
                  key={asset.id}
                  type="button"
                  disabled={disallowed || atCap}
                  onClick={() => toggle(asset)}
                  className={cn(
                    'group relative overflow-hidden rounded-xl border text-left transition-all',
                    isSelected
                      ? 'border-[var(--accent)] ring-2 ring-[var(--accent-soft)]'
                      : 'border-[var(--border-subtle)] hover:border-[var(--border-strong)]',
                    (disallowed || atCap) && 'cursor-not-allowed opacity-45',
                  )}
                >
                  <div className="relative aspect-[4/3] bg-[var(--bg-elevated)]">
                    {asset.category === 'IMAGE' ? (
                      <img
                        src={asset.previewUrl}
                        alt={asset.originalFilename}
                        className="h-full w-full object-cover"
                      />
                    ) : asset.category === 'VIDEO' ? (
                      <div className="flex h-full flex-col items-center justify-center gap-1 text-[var(--text-muted)]">
                        <Film className="h-6 w-6" aria-hidden="true" />
                        <span className="text-[10px] font-medium">VIDEO</span>
                      </div>
                    ) : (
                      <div className="flex h-full flex-col items-center justify-center gap-1 text-[var(--text-muted)]">
                        <FileAudio className="h-6 w-6" aria-hidden="true" />
                        <span className="text-[10px] font-medium">AUDIO</span>
                      </div>
                    )}

                    <div className="absolute left-1.5 top-1.5">
                      <Badge tone="neutral">{asset.category}</Badge>
                    </div>

                    {isSelected && (
                      <div className="absolute right-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-[var(--accent)] text-[10px] font-bold text-[var(--accent-fg)] shadow">
                        {maxSelection > 1 ? orderIndex + 1 : <Check className="h-3 w-3" />}
                      </div>
                    )}
                  </div>

                  <div className="p-2">
                    <p className="truncate text-xs font-medium text-[var(--text-primary)]">
                      {asset.originalFilename}
                    </p>
                    <p className="text-[10px] text-[var(--text-muted)]">
                      {formatBytes(asset.fileSize)}
                      {disallowed ? ' · Unsupported' : ''}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        )}

        <div className="sticky bottom-0 flex items-center justify-end gap-2 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] pt-3">
          <Button variant="secondary" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" size="sm" onClick={handleConfirm}>
            Use {pickedIds.length} {pickedIds.length === 1 ? 'asset' : 'assets'}
          </Button>
        </div>
      </div>
    </SlidePanel>
  );
}
