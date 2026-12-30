'use client';

import {
  PLATFORM_CONTENT_RULES,
  type BrandProfileDto,
  type MediaAssetDto,
  type Platform,
} from '@dxr/shared';
import {
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Eye,
  FileAudio,
  Forward,
  Globe,
  Heart,
  Info,
  MessageCircle,
  MoreHorizontal,
  Send,
  Share2,
  ThumbsDown,
  ThumbsUp,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { PlatformIcon } from '@/components/platform-icon';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

export interface PlatformPreviewProps {
  platform: Platform;
  title: string | null;
  caption: string;
  media: MediaAssetDto[];
  brand: BrandProfileDto | null;
}

function MediaRenderer({
  asset,
  className,
  showControls = true,
}: {
  asset: MediaAssetDto;
  className?: string;
  showControls?: boolean;
}) {
  if (asset.category === 'IMAGE') {
    return (
      <img
        src={asset.previewUrl}
        alt={asset.originalFilename}
        className={cn('h-full w-full object-cover', className)}
      />
    );
  }
  if (asset.category === 'VIDEO') {
    return (
      <video
        src={asset.previewUrl}
        controls={showControls}
        preload="metadata"
        className={cn('h-full w-full bg-black object-contain', className)}
      />
    );
  }
  return (
    <div className={cn('flex flex-col items-center justify-center gap-3 p-5', className)}>
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[var(--accent-soft)] text-[var(--accent)]">
        <FileAudio className="h-6 w-6" aria-hidden="true" />
      </div>
      <p className="max-w-full truncate text-xs font-medium text-[var(--text-primary)]">
        {asset.originalFilename}
      </p>
      <audio src={asset.previewUrl} controls className="w-full max-w-xs" preload="metadata" />
    </div>
  );
}

function InstagramPreview({
  caption,
  media,
  brand,
}: Omit<PlatformPreviewProps, 'platform' | 'title'>) {
  const [index, setIndex] = useState(0);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    setIndex((prev) => (media.length === 0 ? 0 : Math.min(prev, media.length - 1)));
  }, [media.length]);

  const activeMedia = media[index] ?? null;
  const brandName = brand?.brandName ?? 'DXR Studios';
  const handle = brandName.toLowerCase().replace(/[^a-z0-9]+/g, '') || 'dxrstudios';
  const accentColor = brand?.brandColors?.primary ?? '#0F766E';
  const truncated = !expanded && caption.length > 125;
  const visibleCaption = truncated ? caption.slice(0, 125) : caption;

  return (
    <div className="overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[#0B0D12] text-slate-100 shadow-lg">
      {/* Header */}
      <div className="flex items-center justify-between px-3.5 py-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-white ring-2 ring-pink-500/70"
            style={{ backgroundColor: accentColor }}
            aria-hidden="true"
          >
            {brandName.slice(0, 2).toUpperCase()}
          </div>
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold leading-tight text-white">{handle}</p>
            <p className="truncate text-[10px] text-slate-400">Original · Not Connected</p>
          </div>
        </div>
        <MoreHorizontal className="h-4 w-4 text-slate-400" aria-hidden="true" />
      </div>

      {/* Media stage */}
      <div className="relative aspect-[4/3] w-full bg-slate-900">
        {activeMedia ? (
          <MediaRenderer asset={activeMedia} />
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-1.5 p-6 text-center text-slate-500">
            <PlatformIcon platform="INSTAGRAM" className="h-9 w-9 opacity-60" />
            <p className="text-xs font-medium text-slate-400">No media attached</p>
            <p className="text-[11px]">Attach an image or video from the Media Library.</p>
          </div>
        )}
        {media.length > 1 && (
          <>
            <span className="absolute right-2.5 top-2.5 rounded-full bg-black/70 px-2 py-0.5 text-[10px] font-medium text-white">
              {index + 1}/{media.length}
            </span>
            <button
              type="button"
              aria-label="Previous media"
              onClick={() => setIndex((i) => (i - 1 + media.length) % media.length)}
              className="absolute left-2 top-1/2 -translate-y-1/2 rounded-full bg-black/60 p-1 text-white hover:bg-black/80"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              aria-label="Next media"
              onClick={() => setIndex((i) => (i + 1) % media.length)}
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full bg-black/60 p-1 text-white hover:bg-black/80"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </>
        )}
      </div>

      {/* Actions */}
      <div className="flex items-center justify-between px-3.5 py-2.5">
        <div className="flex items-center gap-3.5 text-slate-200">
          <Heart className="h-5 w-5" aria-hidden="true" />
          <MessageCircle className="h-5 w-5" aria-hidden="true" />
          <Send className="h-5 w-5" aria-hidden="true" />
        </div>
        {media.length > 1 && (
          <div className="flex items-center gap-1" aria-hidden="true">
            {media.map((item, i) => (
              <span
                key={item.id}
                className={cn(
                  'h-1.5 w-1.5 rounded-full',
                  i === index ? 'bg-sky-400' : 'bg-slate-600',
                )}
              />
            ))}
          </div>
        )}
        <Bookmark className="h-5 w-5 text-slate-200" aria-hidden="true" />
      </div>

      {/* Caption */}
      <div className="space-y-1 px-3.5 pb-3.5 text-xs leading-relaxed">
        {caption ? (
          <p className="whitespace-pre-wrap break-words text-slate-200">
            <span className="mr-1.5 font-semibold text-white">{handle}</span>
            {visibleCaption}
            {truncated ? (
              <>
                {'… '}
                <button
                  type="button"
                  onClick={() => setExpanded(true)}
                  className="font-medium text-slate-400 hover:text-slate-200"
                >
                  more
                </button>
              </>
            ) : null}
          </p>
        ) : (
          <p className="italic text-slate-500">Write an Instagram caption to preview it here.</p>
        )}
        {caption.length > 2200 && (
          <p className="pt-1 text-[11px] font-medium text-rose-400">
            Over Instagram&apos;s 2,200-character limit ({caption.length.toLocaleString()} chars)
          </p>
        )}
      </div>
    </div>
  );
}

function FacebookPreview({
  caption,
  media,
  brand,
}: Omit<PlatformPreviewProps, 'platform' | 'title'>) {
  const brandName = brand?.brandName ?? 'DXR Studios';
  const accentColor = brand?.brandColors?.primary ?? '#0F766E';
  const shown = media.slice(0, 4);
  const extraCount = media.length - shown.length;

  return (
    <div className="overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[#18191A] text-slate-100 shadow-lg">
      <div className="flex items-center justify-between px-4 py-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
            style={{ backgroundColor: accentColor }}
            aria-hidden="true"
          >
            {brandName.slice(0, 2).toUpperCase()}
          </div>
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold text-white">{brandName}</p>
            <p className="flex items-center gap-1 text-[10px] text-slate-400">
              <span>Draft preview</span>
              <span>·</span>
              <Globe className="h-2.5 w-2.5" aria-hidden="true" />
            </p>
          </div>
        </div>
        <MoreHorizontal className="h-4 w-4 text-slate-400" aria-hidden="true" />
      </div>

      <div className="px-4 pb-3 text-xs leading-relaxed">
        {caption ? (
          <p className="whitespace-pre-wrap break-words text-slate-100">{caption}</p>
        ) : (
          <p className="italic text-slate-500">Write Facebook page post copy to preview it here.</p>
        )}
      </div>

      {shown.length > 0 ? (
        <div
          className={cn(
            'grid gap-0.5 bg-slate-800',
            shown.length === 1 ? 'grid-cols-1' : 'grid-cols-2',
          )}
        >
          {shown.map((asset, i) => (
            <div
              key={asset.id}
              className={cn(
                'relative bg-black',
                shown.length === 1 ? 'aspect-[16/10]' : 'aspect-square',
                shown.length === 3 && i === 0 ? 'col-span-2 aspect-[16/9]' : '',
              )}
            >
              <MediaRenderer asset={asset} />
              {i === shown.length - 1 && extraCount > 0 && (
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/60 text-xl font-bold text-white">
                  +{extraCount}
                </div>
              )}
            </div>
          ))}
        </div>
      ) : (
        <div className="flex aspect-[16/9] items-center justify-center border-y border-slate-800 bg-slate-900/60 text-xs text-slate-500">
          Text-only post preview (attach media for visual layout)
        </div>
      )}

      <div className="grid grid-cols-3 border-t border-slate-800 px-2 py-2 text-[11px] font-medium text-slate-400">
        <span className="flex items-center justify-center gap-1.5 py-1">
          <ThumbsUp className="h-3.5 w-3.5" aria-hidden="true" /> Like
        </span>
        <span className="flex items-center justify-center gap-1.5 py-1">
          <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" /> Comment
        </span>
        <span className="flex items-center justify-center gap-1.5 py-1">
          <Share2 className="h-3.5 w-3.5" aria-hidden="true" /> Share
        </span>
      </div>
    </div>
  );
}

function YouTubePreview({ title, caption, media, brand }: Omit<PlatformPreviewProps, 'platform'>) {
  const [expanded, setExpanded] = useState(false);
  const video = media.find((m) => m.category === 'VIDEO') ?? null;
  const thumbnail = media.find((m) => m.category === 'IMAGE') ?? null;
  const brandName = brand?.brandName ?? 'DXR Studios';
  const accentColor = brand?.brandColors?.primary ?? '#0F766E';
  const truncatedDesc = !expanded && caption.length > 180;
  const visibleDesc = truncatedDesc ? caption.slice(0, 180) : caption;

  return (
    <div className="overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[#0F0F0F] text-slate-100 shadow-lg">
      {/* 16:9 player stage */}
      <div className="relative aspect-video w-full bg-black">
        {video ? (
          <video
            src={video.previewUrl}
            poster={thumbnail?.previewUrl}
            controls
            preload="metadata"
            className="h-full w-full object-contain"
          />
        ) : thumbnail ? (
          <img
            src={thumbnail.previewUrl}
            alt={thumbnail.originalFilename}
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-1.5 text-slate-500">
            <PlatformIcon platform="YOUTUBE" className="h-10 w-10 opacity-70" />
            <p className="text-xs font-medium text-slate-400">16:9 Video Frame</p>
            <p className="text-[11px]">Attach a video and optional thumbnail image.</p>
          </div>
        )}
      </div>

      {/* Title & channel metadata */}
      <div className="space-y-3 p-4">
        <div className="space-y-1">
          <h3 className="text-sm font-semibold leading-snug text-white">
            {title || <span className="italic text-slate-500">Untitled YouTube video</span>}
          </h3>
          {title && title.length > 100 && (
            <p className="text-[11px] font-medium text-rose-400">
              Over YouTube&apos;s 100-character title limit ({title.length} chars)
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-white"
              style={{ backgroundColor: accentColor }}
              aria-hidden="true"
            >
              {brandName.slice(0, 2).toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-white">{brandName}</p>
              <p className="text-[10px] text-slate-400">Channel not connected</p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 text-[11px] text-slate-200">
            <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-1">
              <ThumbsUp className="h-3 w-3" aria-hidden="true" />
              <span className="mx-1 h-3 w-px bg-white/20" aria-hidden="true" />
              <ThumbsDown className="h-3 w-3" aria-hidden="true" />
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-1">
              <Share2 className="h-3 w-3" aria-hidden="true" /> Share
            </span>
          </div>
        </div>

        {/* Description box */}
        <div className="rounded-xl bg-white/5 p-3 text-xs leading-relaxed text-slate-300">
          {caption ? (
            <p className="whitespace-pre-wrap break-words">
              {visibleDesc}
              {truncatedDesc ? (
                <>
                  {'… '}
                  <button
                    type="button"
                    onClick={() => setExpanded(true)}
                    className="font-semibold text-white hover:underline"
                  >
                    ...more
                  </button>
                </>
              ) : null}
            </p>
          ) : (
            <p className="italic text-slate-500">Add a YouTube description to preview it here.</p>
          )}
        </div>
      </div>
    </div>
  );
}

function WhatsAppPreview({
  caption,
  media,
  brand,
}: Omit<PlatformPreviewProps, 'platform' | 'title'>) {
  const brandName = brand?.brandName ?? 'DXR Studios';
  const primaryMedia = media[0] ?? null;

  return (
    <div className="overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[#0B141A] text-slate-100 shadow-lg">
      {/* Channel header */}
      <div className="flex items-center gap-2.5 bg-[#202C33] px-4 py-2.5">
        <PlatformIcon platform="WHATSAPP_CHANNEL" className="h-8 w-8 rounded-full" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-semibold text-white">{brandName}</p>
          <p className="truncate text-[10px] text-emerald-300/80">
            Official Channel · Not Connected
          </p>
        </div>
      </div>

      {/* Chat canvas */}
      <div className="p-4">
        <div className="max-w-[92%] space-y-2 rounded-xl rounded-tl-sm bg-[#202C33] p-2 shadow-sm">
          {primaryMedia && (
            <div className="overflow-hidden rounded-lg bg-[#111B21]">
              <MediaRenderer
                asset={primaryMedia}
                className={primaryMedia.category === 'AUDIO' ? 'py-4' : 'max-h-64'}
              />
            </div>
          )}

          <div className="px-1.5 pb-1 text-xs leading-relaxed">
            {caption ? (
              <p className="whitespace-pre-wrap break-words text-[#E9EDEF]">{caption}</p>
            ) : (
              <p className="italic text-slate-400">
                Write a WhatsApp Channel broadcast message to preview it here.
              </p>
            )}
            <div className="mt-1.5 flex items-center justify-end gap-1.5 text-[10px] text-slate-400">
              <span>Draft</span>
              <span>·</span>
              <Eye className="h-3 w-3" aria-hidden="true" />
              <span>Preview</span>
            </div>
          </div>
        </div>

        <div className="mt-2.5 flex items-center gap-2 text-xs text-slate-400">
          <span className="inline-flex items-center gap-1 rounded-full border border-slate-700 bg-[#111B21] px-2.5 py-0.5 text-[11px]">
            Reactions appear here
          </span>
          <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#202C33]">
            <Forward className="h-3 w-3" aria-hidden="true" />
          </span>
        </div>
      </div>
    </div>
  );
}

export function PlatformPreviewCard(props: PlatformPreviewProps) {
  const rule = PLATFORM_CONTENT_RULES[props.platform];

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <PlatformIcon platform={props.platform} className="h-6 w-6 rounded-lg" />
          <span className="text-xs font-semibold text-[var(--text-primary)]">
            {rule.label} Preview
          </span>
        </div>
        <Badge tone="neutral">Simulated</Badge>
      </div>

      {props.platform === 'INSTAGRAM' && <InstagramPreview {...props} />}
      {props.platform === 'FACEBOOK' && <FacebookPreview {...props} />}
      {props.platform === 'YOUTUBE' && <YouTubePreview {...props} />}
      {props.platform === 'WHATSAPP_CHANNEL' && <WhatsAppPreview {...props} />}

      <p className="flex items-start gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2 text-[11px] leading-relaxed text-[var(--text-muted)]">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--accent)]" aria-hidden="true" />
        <span>
          Simulated preview using your live Brand Profile and attached media. Actual {rule.label}{' '}
          rendering, cropping, and font metrics may differ once published.
        </span>
      </p>
    </div>
  );
}
