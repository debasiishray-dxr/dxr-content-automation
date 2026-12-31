'use client';

import {
  CONTENT_STATUSES,
  PLATFORM_CONTENT_RULES,
  PLATFORM_METADATA,
  SUPPORTED_PLATFORMS,
  type ContentStatus,
  type MediaAssetDto,
  type Platform,
} from '@dxr/shared';
import { ArrowLeft, Images, Loader2, Sparkles, X } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { MediaPickerPanel } from '@/components/content/media-picker-modal';
import { PageHeader } from '@/components/page-header';
import { PlatformIcon } from '@/components/platform-icon';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input, Label, Textarea } from '@/components/ui/field';
import { api, ApiError } from '@/lib/api';
import { draftHref } from '@/lib/demo-mode';
import { cn } from '@/lib/utils';

export default function NewDraftPage() {
  const router = useRouter();
  const [title, setTitle] = useState('');
  const [masterCaption, setMasterCaption] = useState('');
  const [status, setStatus] = useState<ContentStatus>('DRAFT');
  const [platforms, setPlatforms] = useState<Platform[]>(['INSTAGRAM']);
  const [media, setMedia] = useState<MediaAssetDto[]>([]);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function togglePlatform(platform: Platform) {
    setPlatforms((prev) =>
      prev.includes(platform) ? prev.filter((p) => p !== platform) : [...prev, platform],
    );
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!title.trim()) {
      setError('Enter a post title to create your draft.');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const created = await api.createContent({
        title: title.trim(),
        masterCaption,
        status,
        platforms,
        mediaAssetIds: media.map((m) => m.id),
      });
      router.push(draftHref(created.id));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to create content draft.');
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <Link
          href="/drafts"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to Content Drafts
        </Link>
      </div>

      <PageHeader
        title="New Content Draft"
        description="Start a master draft, attach optional Phase 3 media, and choose target channels to open in the Content Creation Studio."
      />

      {error && <Alert tone="danger">{error}</Alert>}

      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="surface-card space-y-5 rounded-2xl p-6"
      >
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="new-draft-title">Post Title</Label>
            <Input
              id="new-draft-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. DXR Studio Session Breakdown"
              maxLength={200}
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="new-draft-status">Initial Status</Label>
            <select
              id="new-draft-status"
              value={status}
              onChange={(e) => setStatus(e.target.value as ContentStatus)}
              className="h-10 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)]"
            >
              {CONTENT_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s === 'IN_REVIEW'
                    ? 'In Review'
                    : s === 'READY'
                      ? 'Ready'
                      : s === 'IDEA'
                        ? 'Idea'
                        : 'Draft'}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label htmlFor="new-draft-caption">Main Caption</Label>
            <span className="font-mono text-xs text-[var(--text-muted)]">
              {masterCaption.length.toLocaleString()} chars
            </span>
          </div>
          <Textarea
            id="new-draft-caption"
            rows={5}
            value={masterCaption}
            onChange={(e) => setMasterCaption(e.target.value)}
            placeholder="Write your core caption. You can customize each platform separately inside the studio."
          />
        </div>

        <div className="space-y-2">
          <Label>Target Platforms</Label>
          <div className="grid gap-2.5 sm:grid-cols-2">
            {SUPPORTED_PLATFORMS.map((p) => {
              const selected = platforms.includes(p);
              const rule = PLATFORM_CONTENT_RULES[p];
              return (
                <button
                  key={p}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => togglePlatform(p)}
                  className={cn(
                    'flex items-start gap-3 rounded-xl border p-3 text-left transition-colors',
                    selected
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:border-[var(--border-strong)]',
                  )}
                >
                  <PlatformIcon platform={p} className="mt-0.5 h-7 w-7 shrink-0 rounded-lg" />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[var(--text-primary)]">
                      {PLATFORM_METADATA[p].name}
                    </p>
                    <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                      Max {rule.captionMaxLength.toLocaleString()} chars · {rule.maxAttachments}{' '}
                      media
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <Label>Master Media Attachments ({media.length})</Label>
            <Button type="button" variant="secondary" size="sm" onClick={() => setPickerOpen(true)}>
              <Images className="h-3.5 w-3.5" aria-hidden="true" />
              Attach from Media Library
            </Button>
          </div>
          {media.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {media.map((asset) => (
                <span
                  key={asset.id}
                  className="inline-flex items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1 text-xs text-[var(--text-primary)]"
                >
                  <span className="max-w-[160px] truncate">{asset.originalFilename}</span>
                  <button
                    type="button"
                    aria-label={`Remove ${asset.originalFilename}`}
                    onClick={() => setMedia((prev) => prev.filter((m) => m.id !== asset.id))}
                    className="text-[var(--text-muted)] hover:text-[var(--danger)]"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[var(--border-subtle)] pt-4">
          <Link
            href="/drafts"
            className="inline-flex h-9 items-center justify-center rounded-xl border border-[var(--border-subtle)] px-4 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
          >
            Cancel
          </Link>
          <Button type="submit" variant="primary" size="md" disabled={submitting}>
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Creating draft…
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                Create &amp; Open Studio
              </>
            )}
          </Button>
        </div>
      </form>

      <MediaPickerPanel
        open={pickerOpen}
        title="Attach Master Media"
        description="Choose assets from your uploaded Phase 3 Media Library."
        selectedIds={media.map((m) => m.id)}
        onClose={() => setPickerOpen(false)}
        onConfirm={setMedia}
      />
    </div>
  );
}
