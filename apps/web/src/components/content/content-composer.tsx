'use client';

import {
  CONTENT_STATUSES,
  PLATFORM_CONTENT_RULES,
  PLATFORM_METADATA,
  SUPPORTED_PLATFORMS,
  validateVariantContent,
  type BrandProfileDto,
  type ContentPostDto,
  type ContentStatus,
  type ContentVariantDto,
  type MediaAssetDto,
  type Platform,
} from '@dxr/shared';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  CloudCheck,
  Copy,
  Eye,
  FileAudio,
  Film,
  History,
  Images,
  Loader2,
  PenLine,
  Plus,
  Save,
  ShieldCheck,
  ShieldOff,
  Trash2,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MediaPickerPanel } from '@/components/content/media-picker-modal';
import { PlatformPreviewCard } from '@/components/content/platform-previews';
import { RevisionHistoryPanel } from '@/components/content/revision-history-panel';
import { PlatformIcon } from '@/components/platform-icon';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input, Label, Textarea } from '@/components/ui/field';
import { api, ApiError } from '@/lib/api';
import { draftHref } from '@/lib/demo-mode';
import { cn, formatBytes, formatDateTime } from '@/lib/utils';

type SaveState = 'saved' | 'dirty' | 'saving' | 'error';

interface VariantFormState {
  title: string;
  caption: string;
  media: MediaAssetDto[];
}

function statusLabel(status: ContentStatus): string {
  if (status === 'IN_REVIEW') return 'In Review';
  if (status === 'READY') return 'Ready';
  if (status === 'IDEA') return 'Idea';
  return 'Draft';
}

function approvalBadgeTone(status: ContentVariantDto['approvalStatus']) {
  if (status === 'APPROVED') return 'success' as const;
  if (status === 'REVOKED') return 'warning' as const;
  return 'neutral' as const;
}

function approvalLabel(variant: ContentVariantDto): string {
  if (variant.approvalStatus === 'APPROVED' && variant.approvedRevision !== null) {
    return `Approved v${variant.approvedRevision}`;
  }
  if (variant.approvalStatus === 'REVOKED') {
    return 'Revoked';
  }
  return 'Unapproved';
}

function serializeMaster(
  title: string,
  caption: string,
  status: ContentStatus,
  platforms: Platform[],
  media: MediaAssetDto[],
): string {
  return JSON.stringify({
    title: title.trim(),
    caption,
    status,
    platforms: [...platforms].sort(),
    mediaIds: media.map((m) => m.id),
  });
}

function serializeVariant(state: VariantFormState | undefined): string {
  if (!state) return '';
  return JSON.stringify({
    title: state.title,
    caption: state.caption,
    mediaIds: state.media.map((m) => m.id),
  });
}

function buildVariantMap(post: ContentPostDto): Record<string, VariantFormState> {
  const map: Record<string, VariantFormState> = {};
  for (const v of post.variants) {
    map[v.platform] = {
      title: v.title ?? '',
      caption: v.caption,
      media: v.attachments.map((att) => att.mediaAsset),
    };
  }
  return map;
}

function MediaStrip({
  media,
  onMove,
  onRemove,
  emptyText,
}: {
  media: MediaAssetDto[];
  onMove: (index: number, delta: -1 | 1) => void;
  onRemove: (index: number) => void;
  emptyText: string;
}) {
  if (media.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-4 py-5 text-center text-xs text-[var(--text-muted)]">
        {emptyText}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
      {media.map((asset, index) => (
        <div
          key={asset.id}
          className="group overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]"
        >
          <div className="relative aspect-[4/3] bg-black/30">
            {asset.category === 'IMAGE' ? (
              <img
                src={asset.previewUrl}
                alt={asset.originalFilename}
                className="h-full w-full object-cover"
              />
            ) : asset.category === 'VIDEO' ? (
              <div className="flex h-full flex-col items-center justify-center gap-1 text-[var(--text-muted)]">
                <Film className="h-5 w-5" aria-hidden="true" />
                <span className="text-[10px] font-medium">VIDEO</span>
              </div>
            ) : (
              <div className="flex h-full flex-col items-center justify-center gap-1 text-[var(--text-muted)]">
                <FileAudio className="h-5 w-5" aria-hidden="true" />
                <span className="text-[10px] font-medium">AUDIO</span>
              </div>
            )}
            <span className="absolute left-1.5 top-1.5 rounded-md bg-black/70 px-1.5 py-0.5 text-[10px] font-semibold text-white">
              #{index + 1}
            </span>
          </div>
          <div className="space-y-1.5 p-2">
            <p className="truncate text-[11px] font-medium text-[var(--text-primary)]">
              {asset.originalFilename}
            </p>
            <div className="flex items-center justify-between gap-1">
              <span className="text-[10px] text-[var(--text-muted)]">
                {formatBytes(asset.fileSize)}
              </span>
              <div className="flex items-center gap-0.5">
                <button
                  type="button"
                  aria-label={`Move ${asset.originalFilename} left`}
                  disabled={index === 0}
                  onClick={() => onMove(index, -1)}
                  className="rounded p-1 text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] disabled:opacity-30"
                >
                  <ArrowLeft className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  aria-label={`Move ${asset.originalFilename} right`}
                  disabled={index === media.length - 1}
                  onClick={() => onMove(index, 1)}
                  className="rounded p-1 text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] disabled:opacity-30"
                >
                  <ArrowRight className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  aria-label={`Remove ${asset.originalFilename}`}
                  onClick={() => onRemove(index)}
                  className="rounded p-1 text-[var(--text-muted)] hover:bg-rose-500/10 hover:text-[var(--danger)]"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

export function ContentComposer({ postId }: { postId: string }) {
  const router = useRouter();
  const [post, setPost] = useState<ContentPostDto | null>(null);
  const [brand, setBrand] = useState<BrandProfileDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Master draft fields
  const [title, setTitle] = useState('');
  const [masterCaption, setMasterCaption] = useState('');
  const [status, setStatus] = useState<ContentStatus>('DRAFT');
  const [platforms, setPlatforms] = useState<Platform[]>([]);
  const [masterMedia, setMasterMedia] = useState<MediaAssetDto[]>([]);

  // Per-platform variant fields
  const [variantForms, setVariantForms] = useState<Record<string, VariantFormState>>({});
  const [activePlatform, setActivePlatform] = useState<Platform | null>(null);
  const [mobilePane, setMobilePane] = useState<'edit' | 'preview'>('edit');

  // Saved snapshots to detect real changes (prevents no-op revisions & detects dirty state)
  const savedMasterRef = useRef('');
  const savedVariantsRef = useRef<Record<string, string>>({});
  const isSavingRef = useRef(false);

  const [saveState, setSaveState] = useState<SaveState>('saved');
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
  const [banner, setBanner] = useState<{
    tone: 'info' | 'warning' | 'success' | 'danger';
    text: string;
  } | null>(null);

  // Modals / panels
  const [pickerTarget, setPickerTarget] = useState<'master' | Platform | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyRefreshKey, setHistoryRefreshKey] = useState(0);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [approvalNote, setApprovalNote] = useState('');

  const hydrateFromPost = useCallback((loaded: ContentPostDto, preserveActivePlatform = true) => {
    setPost(loaded);
    const loadedTitle = loaded.title;
    const loadedCaption = loaded.masterCaption;
    const loadedStatus = loaded.status;
    const loadedPlatforms = loaded.variants.map((v) => v.platform);
    const loadedMedia = loaded.attachments.map((att) => att.mediaAsset);
    const loadedVariants = buildVariantMap(loaded);

    setTitle(loadedTitle);
    setMasterCaption(loadedCaption);
    setStatus(loadedStatus);
    setPlatforms(loadedPlatforms);
    setMasterMedia(loadedMedia);
    setVariantForms(loadedVariants);

    savedMasterRef.current = serializeMaster(
      loadedTitle,
      loadedCaption,
      loadedStatus,
      loadedPlatforms,
      loadedMedia,
    );
    const vSnaps: Record<string, string> = {};
    for (const p of loadedPlatforms) {
      vSnaps[p] = serializeVariant(loadedVariants[p]);
    }
    savedVariantsRef.current = vSnaps;

    setActivePlatform((prev) => {
      if (preserveActivePlatform && prev && loadedPlatforms.includes(prev)) return prev;
      return loadedPlatforms[0] ?? null;
    });
    setLastSavedAt(loaded.updatedAt);
    setSaveState('saved');
  }, []);

  const loadInitial = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [postRes, brandRes] = await Promise.all([
        api.getContent(postId),
        api.getBrand().catch(() => null),
      ]);
      setBrand(brandRes);
      hydrateFromPost(postRes, false);
    } catch (err) {
      setLoadError(err instanceof ApiError ? err.message : 'Unable to load content draft.');
    } finally {
      setLoading(false);
    }
  }, [postId, hydrateFromPost]);

  useEffect(() => {
    void loadInitial();
  }, [loadInitial]);

  // Compute dirty flags
  const masterDirty = useMemo(() => {
    if (!post) return false;
    return (
      serializeMaster(title, masterCaption, status, platforms, masterMedia) !==
      savedMasterRef.current
    );
  }, [post, title, masterCaption, status, platforms, masterMedia]);

  const dirtyPlatforms = useMemo(() => {
    if (!post) return [] as Platform[];
    return platforms.filter(
      (p) => serializeVariant(variantForms[p]) !== (savedVariantsRef.current[p] ?? ''),
    );
  }, [post, platforms, variantForms]);

  const isDirty = masterDirty || dirtyPlatforms.length > 0;

  // Validate active & dirty variants client-side (never truncates)
  const variantIssues = useMemo(() => {
    const out: Partial<Record<Platform, ReturnType<typeof validateVariantContent>>> = {};
    for (const p of platforms) {
      const f = variantForms[p];
      if (!f) continue;
      out[p] = validateVariantContent(p, {
        title: PLATFORM_CONTENT_RULES[p].titleSupported ? f.title : null,
        caption: f.caption,
        mediaCategories: f.media.map((m) => m.category),
      });
    }
    return out;
  }, [platforms, variantForms]);

  const hasValidationErrors = useMemo(() => {
    if (!title.trim()) return true;
    return platforms.some((p) => (variantIssues[p]?.length ?? 0) > 0);
  }, [title, platforms, variantIssues]);

  // Reflect dirty state in saveStatus pill
  useEffect(() => {
    if (!post || isSavingRef.current) return;
    if (isDirty) {
      setSaveState((prev) => (prev === 'error' ? 'error' : 'dirty'));
    } else if (saveState === 'dirty') {
      setSaveState('saved');
    }
  }, [isDirty, post, saveState]);

  // Unsaved changes browser navigation protection
  useEffect(() => {
    function handleBeforeUnload(event: BeforeUnloadEvent) {
      if (isDirty) {
        event.preventDefault();
        event.returnValue = '';
      }
    }
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isDirty]);

  const saveChanges = useCallback(
    async (source: 'auto' | 'manual' = 'manual') => {
      if (!post || isSavingRef.current) return;
      if (!title.trim()) {
        if (source === 'manual') {
          setBanner({ tone: 'danger', text: 'Post title cannot be empty.' });
        }
        return;
      }

      const needMaster =
        serializeMaster(title, masterCaption, status, platforms, masterMedia) !==
        savedMasterRef.current;
      const variantsToSave = platforms.filter(
        (p) => serializeVariant(variantForms[p]) !== (savedVariantsRef.current[p] ?? ''),
      );

      if (!needMaster && variantsToSave.length === 0) {
        setSaveState('saved');
        return;
      }

      // Skip saving invalid variants on autosave (show clear inline errors instead).
      const validVariantsToSave = variantsToSave.filter(
        (p) => (variantIssues[p]?.length ?? 0) === 0,
      );
      if (!needMaster && validVariantsToSave.length === 0) {
        setSaveState('error');
        if (source === 'manual') {
          setBanner({
            tone: 'danger',
            text: 'Fix the highlighted platform validation errors before saving.',
          });
        }
        return;
      }

      isSavingRef.current = true;
      setSaveState('saving');
      if (source === 'manual') setBanner(null);

      try {
        let latestPost = post;
        const invalidatedPlatforms: Platform[] = [];

        if (needMaster) {
          const masterRes = await api.updateContent(post.id, {
            title: title.trim(),
            masterCaption,
            status,
            platforms,
            mediaAssetIds: masterMedia.map((m) => m.id),
            changeSummary: source === 'auto' ? 'Autosaved draft changes' : 'Saved draft changes',
          });
          latestPost = masterRes.post;
          savedMasterRef.current = serializeMaster(
            latestPost.title,
            latestPost.masterCaption,
            latestPost.status,
            latestPost.variants.map((v) => v.platform),
            latestPost.attachments.map((a) => a.mediaAsset),
          );
          // Initialize snapshots for newly added platform variants
          for (const v of latestPost.variants) {
            if (!savedVariantsRef.current[v.platform]) {
              savedVariantsRef.current[v.platform] = serializeVariant({
                title: v.title ?? '',
                caption: v.caption,
                media: v.attachments.map((a) => a.mediaAsset),
              });
            }
          }
          setVariantForms((prev) => {
            const next = { ...prev };
            for (const v of latestPost.variants) {
              if (!next[v.platform]) {
                next[v.platform] = {
                  title: v.title ?? '',
                  caption: v.caption,
                  media: v.attachments.map((a) => a.mediaAsset),
                };
              }
            }
            return next;
          });
        }

        for (const platform of validVariantsToSave) {
          const form = variantForms[platform];
          if (!form) continue;
          const rule = PLATFORM_CONTENT_RULES[platform];
          const res = await api.upsertVariant(post.id, platform, {
            title: rule.titleSupported ? form.title || null : null,
            caption: form.caption,
            mediaAssetIds: form.media.map((m) => m.id),
            changeSummary:
              source === 'auto' ? 'Autosaved platform variant' : 'Saved platform variant',
          });
          if (res.approvalInvalidated) {
            invalidatedPlatforms.push(platform);
          }
          savedVariantsRef.current[platform] = serializeVariant({
            title: res.variant.title ?? '',
            caption: res.variant.caption,
            media: res.variant.attachments.map((a) => a.mediaAsset),
          });
          latestPost = {
            ...latestPost,
            updatedAt: res.variant.updatedAt,
            variants: latestPost.variants.map((v) => (v.platform === platform ? res.variant : v)),
          };
        }

        setPost(latestPost);
        setLastSavedAt(latestPost.updatedAt);
        setHistoryRefreshKey((k) => k + 1);

        if (invalidatedPlatforms.length > 0) {
          const names = invalidatedPlatforms.map((p) => PLATFORM_METADATA[p].name).join(', ');
          setBanner({
            tone: 'warning',
            text: `Approval for ${names} was automatically invalidated because content was edited to a new revision. Review and re-approve when ready.`,
          });
        } else if (source === 'manual' && validVariantsToSave.length === variantsToSave.length) {
          setBanner({ tone: 'success', text: 'All changes saved to PostgreSQL.' });
        }

        const stillDirty = validVariantsToSave.length < variantsToSave.length || !title.trim();
        setSaveState(stillDirty ? 'error' : 'saved');
      } catch (err) {
        setSaveState('error');
        setBanner({
          tone: 'danger',
          text: err instanceof ApiError ? err.message : 'Failed to save changes.',
        });
      } finally {
        isSavingRef.current = false;
      }
    },
    [post, title, masterCaption, status, platforms, masterMedia, variantForms, variantIssues],
  );

  // Debounced autosave (1.2s after last edit)
  useEffect(() => {
    if (!post || !isDirty || hasValidationErrors) return;
    const timer = window.setTimeout(() => {
      void saveChanges('auto');
    }, 1200);
    return () => window.clearTimeout(timer);
  }, [post, isDirty, hasValidationErrors, saveChanges]);

  function togglePlatform(platform: Platform) {
    setPlatforms((prev) => {
      if (prev.includes(platform)) {
        const next = prev.filter((p) => p !== platform);
        if (activePlatform === platform) {
          setActivePlatform(next[0] ?? null);
        }
        return next;
      }
      const next = [...prev, platform];
      setVariantForms((forms) => {
        if (forms[platform]) return forms;
        const rule = PLATFORM_CONTENT_RULES[platform];
        return {
          ...forms,
          [platform]: {
            title: rule.titleSupported && title.length <= rule.titleMaxLength ? title : '',
            caption: masterCaption.length <= rule.captionMaxLength ? masterCaption : '',
            media: [],
          },
        };
      });
      setActivePlatform(platform);
      return next;
    });
  }

  function updateVariantField(platform: Platform, patch: Partial<VariantFormState>) {
    setVariantForms((prev) => ({
      ...prev,
      [platform]: {
        title: prev[platform]?.title ?? '',
        caption: prev[platform]?.caption ?? '',
        media: prev[platform]?.media ?? [],
        ...patch,
      },
    }));
  }

  function copyFromMaster(platform: Platform) {
    const rule = PLATFORM_CONTENT_RULES[platform];
    const compatibleMedia = masterMedia
      .filter((m) => rule.allowedMediaCategories.includes(m.category))
      .slice(0, rule.maxAttachments);
    const skippedCount = masterMedia.length - compatibleMedia.length;

    updateVariantField(platform, {
      title: rule.titleSupported ? title : '',
      caption: masterCaption,
      media: compatibleMedia,
    });

    if (skippedCount > 0) {
      setBanner({
        tone: 'info',
        text: `Copied master text into ${rule.label}. ${skippedCount} master media item(s) were skipped because they exceed ${rule.label} limits or supported types.`,
      });
    } else if (masterCaption.length > rule.captionMaxLength) {
      setBanner({
        tone: 'warning',
        text: `Copied full master caption (${masterCaption.length.toLocaleString()} chars) without truncating — trim it to fit ${rule.label}'s ${rule.captionMaxLength.toLocaleString()}-char limit.`,
      });
    }
  }

  function moveMedia(list: MediaAssetDto[], index: number, delta: -1 | 1): MediaAssetDto[] {
    const next = [...list];
    const target = index + delta;
    if (target < 0 || target >= next.length) return list;
    const temp = next[index]!;
    next[index] = next[target]!;
    next[target] = temp;
    return next;
  }

  async function handleApproveVariant(platform: Platform) {
    if (!post) return;
    const variant = post.variants.find((v) => v.platform === platform);
    if (!variant) return;
    setBusyAction('approve');
    setBanner(null);
    try {
      const updated = await api.approveVariant(post.id, platform, {
        revisionNumber: variant.currentRevision,
        note: approvalNote.trim() || null,
      });
      setApprovalNote('');
      setPost((prev) =>
        prev
          ? {
              ...prev,
              variants: prev.variants.map((v) => (v.platform === platform ? updated : v)),
            }
          : prev,
      );
      setHistoryRefreshKey((k) => k + 1);
      setBanner({
        tone: 'success',
        text: `Approved ${PLATFORM_METADATA[platform].name} revision v${updated.approvedRevision}. Editing this variant will invalidate the approval.`,
      });
    } catch (err) {
      setBanner({
        tone: 'danger',
        text: err instanceof ApiError ? err.message : 'Unable to approve variant.',
      });
    } finally {
      setBusyAction(null);
    }
  }

  async function handleRevokeVariant(platform: Platform) {
    if (!post) return;
    setBusyAction('revoke');
    setBanner(null);
    try {
      const updated = await api.revokeVariantApproval(post.id, platform, {
        note: approvalNote.trim() || null,
      });
      setApprovalNote('');
      setPost((prev) =>
        prev
          ? {
              ...prev,
              variants: prev.variants.map((v) => (v.platform === platform ? updated : v)),
            }
          : prev,
      );
      setHistoryRefreshKey((k) => k + 1);
      setBanner({
        tone: 'info',
        text: `Approval revoked for ${PLATFORM_METADATA[platform].name}.`,
      });
    } catch (err) {
      setBanner({
        tone: 'danger',
        text: err instanceof ApiError ? err.message : 'Unable to revoke approval.',
      });
    } finally {
      setBusyAction(null);
    }
  }

  async function handleDuplicate() {
    if (!post) return;
    setBusyAction('duplicate');
    try {
      const copy = await api.duplicateContent(post.id);
      router.push(draftHref(copy.id));
    } catch (err) {
      setBanner({
        tone: 'danger',
        text: err instanceof ApiError ? err.message : 'Unable to duplicate draft.',
      });
      setBusyAction(null);
    }
  }

  async function handleDelete() {
    if (!post) return;
    setBusyAction('delete');
    try {
      await api.deleteContent(post.id);
      router.push('/drafts');
    } catch (err) {
      setBanner({
        tone: 'danger',
        text: err instanceof ApiError ? err.message : 'Unable to delete draft.',
      });
      setBusyAction(null);
    }
  }

  async function handleRestorePostRevision(revisionNumber: number) {
    if (!post) return;
    const res = await api.restoreContentRevision(post.id, revisionNumber);
    hydrateFromPost(res.post);
    setHistoryRefreshKey((k) => k + 1);
    setBanner({
      tone: res.warnings?.length ? 'warning' : 'success',
      text: `Restored master draft from v${revisionNumber} as new revision v${res.post.currentRevision}.${res.warnings?.length ? ` ${res.warnings[0]}` : ''}`,
    });
  }

  async function handleRestoreVariantRevision(platform: Platform, revisionNumber: number) {
    if (!post) return;
    const res = await api.restoreVariantRevision(post.id, platform, revisionNumber);
    const updatedPost = await api.getContent(post.id);
    hydrateFromPost(updatedPost);
    setHistoryRefreshKey((k) => k + 1);
    setBanner({
      tone: res.approvalInvalidated || res.warnings?.length ? 'warning' : 'success',
      text: `Restored ${PLATFORM_METADATA[platform].name} from v${revisionNumber} as new revision v${res.variant.currentRevision}.${res.approvalInvalidated ? ' Previous approval was invalidated.' : ''}${res.warnings?.length ? ` ${res.warnings[0]}` : ''}`,
    });
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24 text-sm text-[var(--text-muted)]">
        <Loader2 className="mr-2 h-5 w-5 animate-spin text-[var(--accent)]" aria-hidden="true" />
        Loading Content Creation Studio…
      </div>
    );
  }

  if (loadError || !post) {
    return (
      <div className="space-y-4">
        <Link
          href="/drafts"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" /> Back to Content Drafts
        </Link>
        <Alert tone="danger">{loadError ?? 'Content draft not found.'}</Alert>
      </div>
    );
  }

  const activeVariantRecord = activePlatform
    ? (post.variants.find((v) => v.platform === activePlatform) ?? null)
    : null;
  const activeVariantForm = activePlatform ? variantForms[activePlatform] : undefined;
  const activeRule = activePlatform ? PLATFORM_CONTENT_RULES[activePlatform] : null;
  const activeIssues = activePlatform ? (variantIssues[activePlatform] ?? []) : [];
  const activeVariantDirty = activePlatform ? dirtyPlatforms.includes(activePlatform) : false;

  const captionRatio =
    activeRule && activeVariantForm
      ? Math.min(
          100,
          Math.round((activeVariantForm.caption.length / activeRule.captionMaxLength) * 100),
        )
      : 0;
  const captionOver = Boolean(
    activeRule &&
    activeVariantForm &&
    activeVariantForm.caption.length > activeRule.captionMaxLength,
  );

  return (
    <div className="space-y-5">
      {/* Studio Top Bar */}
      <div className="surface-card flex flex-col gap-3 rounded-2xl p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => {
              if (isDirty) setConfirmLeave(true);
              else router.push('/drafts');
            }}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Drafts
          </button>

          <Badge tone="neutral">Master v{post.currentRevision}</Badge>

          <label htmlFor="studio-status-select" className="sr-only">
            Draft status
          </label>
          <select
            id="studio-status-select"
            value={status}
            onChange={(e) => setStatus(e.target.value as ContentStatus)}
            className="h-8 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-xs font-medium text-[var(--text-primary)]"
          >
            {CONTENT_STATUSES.map((s) => (
              <option key={s} value={s}>
                {statusLabel(s)}
              </option>
            ))}
          </select>

          <span
            aria-live="polite"
            className={cn(
              'inline-flex items-center gap-1.5 text-xs',
              saveState === 'saved' && 'text-[var(--success)]',
              saveState === 'dirty' && 'text-[var(--warning)]',
              saveState === 'saving' && 'text-[var(--text-secondary)]',
              saveState === 'error' && 'text-[var(--danger)]',
            )}
          >
            {saveState === 'saving' && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            {saveState === 'saved' && <CloudCheck className="h-3.5 w-3.5" />}
            {saveState === 'dirty' && <AlertCircle className="h-3.5 w-3.5" />}
            {saveState === 'error' && <AlertCircle className="h-3.5 w-3.5" />}
            <span>
              {saveState === 'saving'
                ? 'Saving…'
                : saveState === 'dirty'
                  ? 'Unsaved changes'
                  : saveState === 'error'
                    ? 'Save blocked — check errors'
                    : lastSavedAt
                      ? `Saved ${formatDateTime(lastSavedAt)}`
                      : 'All changes saved'}
            </span>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" size="sm" onClick={() => setHistoryOpen(true)}>
            <History className="h-3.5 w-3.5" aria-hidden="true" />
            Revisions
          </Button>
          <Button
            variant="secondary"
            size="sm"
            disabled={busyAction !== null}
            onClick={() => void handleDuplicate()}
          >
            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            Duplicate
          </Button>
          <Button
            variant="secondary"
            size="sm"
            disabled={busyAction !== null}
            onClick={() => setConfirmDelete(true)}
          >
            <Trash2 className="h-3.5 w-3.5 text-[var(--danger)]" aria-hidden="true" />
            Delete
          </Button>
          <Button
            variant="primary"
            size="sm"
            disabled={saveState === 'saving'}
            onClick={() => void saveChanges('manual')}
          >
            <Save className="h-3.5 w-3.5" aria-hidden="true" />
            Save now
          </Button>
        </div>
      </div>

      {confirmLeave && (
        <Alert tone="warning">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <span>You have unsaved changes. Leave this draft anyway?</span>
            <div className="flex items-center gap-2">
              <Button variant="secondary" size="sm" onClick={() => setConfirmLeave(false)}>
                Stay &amp; edit
              </Button>
              <Button variant="danger" size="sm" onClick={() => router.push('/drafts')}>
                Discard &amp; leave
              </Button>
            </div>
          </div>
        </Alert>
      )}

      {confirmDelete && (
        <Alert tone="danger">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <span>
              Permanently delete &ldquo;{post.title}&rdquo;, all platform variants, revisions, and
              approvals?
            </span>
            <div className="flex items-center gap-2">
              <Button variant="secondary" size="sm" onClick={() => setConfirmDelete(false)}>
                Cancel
              </Button>
              <Button
                variant="danger"
                size="sm"
                disabled={busyAction === 'delete'}
                onClick={() => void handleDelete()}
              >
                {busyAction === 'delete' ? 'Deleting…' : 'Confirm delete'}
              </Button>
            </div>
          </div>
        </Alert>
      )}

      {banner && (
        <Alert tone={banner.tone}>
          <div className="flex items-start justify-between gap-2">
            <span>{banner.text}</span>
            <button
              type="button"
              aria-label="Dismiss notice"
              onClick={() => setBanner(null)}
              className="opacity-70 hover:opacity-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </Alert>
      )}

      {/* Mobile Edit / Preview Switch */}
      <div className="flex rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1 lg:hidden">
        <button
          type="button"
          onClick={() => setMobilePane('edit')}
          className={cn(
            'flex flex-1 items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-medium',
            mobilePane === 'edit'
              ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
              : 'text-[var(--text-secondary)]',
          )}
        >
          <PenLine className="h-3.5 w-3.5" aria-hidden="true" />
          Composer
        </button>
        <button
          type="button"
          onClick={() => setMobilePane('preview')}
          className={cn(
            'flex flex-1 items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-medium',
            mobilePane === 'preview'
              ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
              : 'text-[var(--text-secondary)]',
          )}
        >
          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
          Preview Studio
        </button>
      </div>

      {/* Main Split-Pane Creator Studio */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Master Composer & Platform Variants */}
        <div
          className={cn('space-y-5 lg:col-span-7', mobilePane === 'preview' && 'hidden lg:block')}
        >
          {/* Master Content Card */}
          <section aria-label="Master content" className="surface-card space-y-4 rounded-2xl p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">Master Content</h2>
              <span className="text-[11px] text-[var(--text-muted)]">
                Shared baseline across selected channels
              </span>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="studio-title">Post Title</Label>
              <Input
                id="studio-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Give this content piece a clear title…"
                maxLength={200}
              />
              {!title.trim() && (
                <p className="text-xs text-[var(--danger)]">Post title is required.</p>
              )}
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="studio-master-caption">Main Caption</Label>
                <span className="font-mono text-[11px] text-[var(--text-muted)]">
                  {masterCaption.length.toLocaleString()} chars
                </span>
              </div>
              <Textarea
                id="studio-master-caption"
                rows={4}
                value={masterCaption}
                onChange={(e) => setMasterCaption(e.target.value)}
                placeholder="Draft your core message here, then tailor each platform variant below…"
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <Label>Master Media Pool ({masterMedia.length})</Label>
                <Button variant="secondary" size="sm" onClick={() => setPickerTarget('master')}>
                  <Images className="h-3.5 w-3.5" aria-hidden="true" />
                  Attach media
                </Button>
              </div>
              <MediaStrip
                media={masterMedia}
                emptyText="No master media attached. Pick images, videos, or audio from your Phase 3 Media Library."
                onMove={(i, d) => setMasterMedia((prev) => moveMedia(prev, i, d))}
                onRemove={(i) => setMasterMedia((prev) => prev.filter((_, idx) => idx !== i))}
              />
            </div>

            {/* Platform selector checkboxes */}
            <div className="space-y-2 border-t border-[var(--border-subtle)] pt-4">
              <Label>Target Platforms (select one or more)</Label>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {SUPPORTED_PLATFORMS.map((p) => {
                  const selected = platforms.includes(p);
                  return (
                    <button
                      key={p}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => togglePlatform(p)}
                      className={cn(
                        'flex items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs font-medium transition-colors',
                        selected
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]',
                      )}
                    >
                      <PlatformIcon platform={p} className="h-5 w-5 rounded-md" />
                      <span className="truncate">{PLATFORM_METADATA[p].name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Platform Variant Editor Tabs */}
          {platforms.length > 0 ? (
            <section
              aria-label="Platform variants"
              className="surface-card space-y-4 rounded-2xl p-5"
            >
              <div
                role="tablist"
                aria-label="Selected platforms"
                className="flex flex-wrap gap-1.5 border-b border-[var(--border-subtle)] pb-3"
              >
                {platforms.map((p) => {
                  const record = post.variants.find((v) => v.platform === p);
                  const active = activePlatform === p;
                  const pIssues = variantIssues[p] ?? [];
                  return (
                    <button
                      key={p}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setActivePlatform(p)}
                      className={cn(
                        'inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors',
                        active
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]',
                      )}
                    >
                      <PlatformIcon platform={p} className="h-4 w-4 rounded" />
                      <span>{PLATFORM_METADATA[p].name}</span>
                      {pIssues.length > 0 ? (
                        <Badge tone="danger">Invalid</Badge>
                      ) : record ? (
                        <Badge tone={approvalBadgeTone(record.approvalStatus)}>
                          {approvalLabel(record)}
                        </Badge>
                      ) : null}
                    </button>
                  );
                })}
              </div>

              {activePlatform && activeRule && activeVariantForm && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                          {activeRule.label} Variant
                        </h3>
                        {activeVariantRecord && (
                          <Badge tone="neutral">v{activeVariantRecord.currentRevision}</Badge>
                        )}
                      </div>
                      <p className="text-[11px] text-[var(--text-muted)]">{activeRule.guidance}</p>
                    </div>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => copyFromMaster(activePlatform)}
                    >
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      Copy from master
                    </Button>
                  </div>

                  {activeRule.titleSupported && (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <Label htmlFor="variant-title">{activeRule.titleLabel}</Label>
                        <span
                          className={cn(
                            'font-mono text-[11px]',
                            activeVariantForm.title.length > activeRule.titleMaxLength
                              ? 'font-semibold text-[var(--danger)]'
                              : 'text-[var(--text-muted)]',
                          )}
                        >
                          {activeVariantForm.title.length} / {activeRule.titleMaxLength}
                        </span>
                      </div>
                      <Input
                        id="variant-title"
                        value={activeVariantForm.title}
                        onChange={(e) =>
                          updateVariantField(activePlatform, { title: e.target.value })
                        }
                        placeholder="Enter platform-specific video title…"
                      />
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <Label htmlFor="variant-caption">{activeRule.captionLabel}</Label>
                      <span
                        className={cn(
                          'font-mono text-[11px]',
                          captionOver
                            ? 'font-semibold text-[var(--danger)]'
                            : activeVariantForm.caption.length >= activeRule.captionMaxLength * 0.9
                              ? 'text-[var(--warning)]'
                              : 'text-[var(--text-muted)]',
                        )}
                      >
                        {activeVariantForm.caption.length.toLocaleString()} /{' '}
                        {activeRule.captionMaxLength.toLocaleString()}
                      </span>
                    </div>
                    <Textarea
                      id="variant-caption"
                      rows={5}
                      value={activeVariantForm.caption}
                      onChange={(e) =>
                        updateVariantField(activePlatform, { caption: e.target.value })
                      }
                      placeholder={`Write tailored copy for ${activeRule.label}…`}
                    />
                    <div className="h-1.5 overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                      <div
                        className={cn(
                          'h-full transition-all',
                          captionOver
                            ? 'bg-[var(--danger)]'
                            : captionRatio >= 90
                              ? 'bg-[var(--warning)]'
                              : 'bg-[var(--accent)]',
                        )}
                        style={{ width: `${captionRatio}%` }}
                      />
                    </div>
                  </div>

                  {/* Platform-specific media selection */}
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Label>
                        {activeRule.label} Media ({activeVariantForm.media.length} /{' '}
                        {activeRule.maxAttachments})
                      </Label>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => setPickerTarget(activePlatform)}
                      >
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        Select media
                      </Button>
                    </div>
                    <MediaStrip
                      media={activeVariantForm.media}
                      emptyText={`No media selected for ${activeRule.label}. Allowed: ${activeRule.allowedMediaCategories.join(', ')} (max ${activeRule.maxAttachments}).`}
                      onMove={(i, d) =>
                        updateVariantField(activePlatform, {
                          media: moveMedia(activeVariantForm.media, i, d),
                        })
                      }
                      onRemove={(i) =>
                        updateVariantField(activePlatform, {
                          media: activeVariantForm.media.filter((_, idx) => idx !== i),
                        })
                      }
                    />
                  </div>

                  {activeIssues.length > 0 && (
                    <Alert tone="danger">
                      <ul className="list-disc space-y-0.5 pl-4 text-xs">
                        {activeIssues.map((issue, idx) => (
                          <li key={idx}>{issue.message}</li>
                        ))}
                      </ul>
                    </Alert>
                  )}

                  {/* Explicit Per-Variant Exact-Revision Approval Box */}
                  <div className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        {activeVariantRecord?.approvalStatus === 'APPROVED' ? (
                          <CheckCircle2
                            className="h-4 w-4 text-[var(--success)]"
                            aria-hidden="true"
                          />
                        ) : activeVariantRecord?.approvalStatus === 'REVOKED' ? (
                          <ShieldOff className="h-4 w-4 text-[var(--warning)]" aria-hidden="true" />
                        ) : (
                          <ShieldCheck
                            className="h-4 w-4 text-[var(--text-muted)]"
                            aria-hidden="true"
                          />
                        )}
                        <span className="text-xs font-semibold text-[var(--text-primary)]">
                          Variant Approval (Exact Revision Lock)
                        </span>
                      </div>
                      {activeVariantRecord && (
                        <Badge tone={approvalBadgeTone(activeVariantRecord.approvalStatus)}>
                          {approvalLabel(activeVariantRecord)}
                        </Badge>
                      )}
                    </div>

                    {activeVariantRecord?.approvalStatus === 'APPROVED' &&
                    activeVariantRecord.approvedRevision !== null ? (
                      <p className="text-xs text-[var(--text-secondary)]">
                        Approved for exact revision{' '}
                        <strong className="text-[var(--text-primary)]">
                          v{activeVariantRecord.approvedRevision}
                        </strong>
                        {activeVariantRecord.approvedBy
                          ? ` by ${activeVariantRecord.approvedBy.email}`
                          : ''}
                        {activeVariantRecord.approvedAt
                          ? ` on ${formatDateTime(activeVariantRecord.approvedAt)}`
                          : ''}
                        . Any edit automatically invalidates this approval.
                      </p>
                    ) : activeVariantRecord?.approvalStatus === 'REVOKED' ? (
                      <p className="text-xs text-[var(--text-secondary)]">
                        Approval was explicitly revoked. Review the latest content and approve
                        revision v{activeVariantRecord.currentRevision} when ready.
                      </p>
                    ) : (
                      <p className="text-xs text-[var(--text-secondary)]">
                        Unapproved by default. Approving records authorization for revision{' '}
                        <strong className="text-[var(--text-primary)]">
                          v{activeVariantRecord?.currentRevision ?? 1}
                        </strong>{' '}
                        only.
                      </p>
                    )}

                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                      <Input
                        aria-label="Approval note"
                        placeholder="Optional approval or revocation note…"
                        value={approvalNote}
                        onChange={(e) => setApprovalNote(e.target.value)}
                        className="h-8 flex-1 text-xs"
                        maxLength={500}
                      />
                      {activeVariantRecord?.approvalStatus === 'APPROVED' ? (
                        <Button
                          variant="secondary"
                          size="sm"
                          disabled={busyAction !== null}
                          onClick={() => void handleRevokeVariant(activePlatform)}
                        >
                          <ShieldOff className="h-3.5 w-3.5" aria-hidden="true" />
                          Revoke approval
                        </Button>
                      ) : (
                        <Button
                          variant="primary"
                          size="sm"
                          disabled={
                            busyAction !== null ||
                            !activeVariantRecord ||
                            activeVariantDirty ||
                            activeIssues.length > 0 ||
                            masterDirty
                          }
                          onClick={() => void handleApproveVariant(activePlatform)}
                        >
                          <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                          Approve v{activeVariantRecord?.currentRevision ?? 1}
                        </Button>
                      )}
                    </div>
                    {(activeVariantDirty || masterDirty) && (
                      <p className="text-[11px] text-[var(--warning)]">
                        Save pending changes before approving so the exact latest revision is
                        locked.
                      </p>
                    )}
                    <p className="text-[11px] text-[var(--text-muted)]">
                      Approval foundation only — no automatic publishing is executed in Phase 4.
                    </p>
                  </div>
                </div>
              )}
            </section>
          ) : (
            <Alert tone="info">
              Select at least one platform above (Instagram, Facebook, YouTube, or WhatsApp Channel)
              to tailor platform-specific variants, live previews, and revision approvals.
            </Alert>
          )}
        </div>

        {/* Right: Live Preview Studio */}
        <aside
          aria-label="Live preview studio"
          className={cn(
            'lg:col-span-5 lg:sticky lg:top-6 lg:self-start',
            mobilePane === 'edit' && 'hidden lg:block',
          )}
        >
          <div className="surface-card space-y-4 rounded-2xl p-5">
            {activePlatform && activeVariantForm ? (
              <PlatformPreviewCard
                platform={activePlatform}
                title={
                  PLATFORM_CONTENT_RULES[activePlatform].titleSupported
                    ? activeVariantForm.title || title
                    : null
                }
                caption={activeVariantForm.caption}
                media={activeVariantForm.media}
                brand={brand}
              />
            ) : (
              <div className="space-y-2 py-12 text-center">
                <Eye className="mx-auto h-7 w-7 text-[var(--text-muted)]" aria-hidden="true" />
                <p className="text-sm font-medium text-[var(--text-primary)]">Preview Studio</p>
                <p className="text-xs text-[var(--text-muted)]">
                  Enable a target platform to preview your attached media and tailored text.
                </p>
              </div>
            )}
          </div>
        </aside>
      </div>

      {/* Phase 3 Integrated Media Library Picker */}
      <MediaPickerPanel
        open={pickerTarget !== null}
        title={
          pickerTarget === 'master'
            ? 'Attach Master Media'
            : pickerTarget
              ? `Select ${PLATFORM_METADATA[pickerTarget].name} Media`
              : 'Select Media'
        }
        description={
          pickerTarget === 'master'
            ? 'Select assets from your uploaded Phase 3 Media Library.'
            : pickerTarget
              ? PLATFORM_CONTENT_RULES[pickerTarget].guidance
              : ''
        }
        selectedIds={
          pickerTarget === 'master'
            ? masterMedia.map((m) => m.id)
            : pickerTarget
              ? (variantForms[pickerTarget]?.media ?? []).map((m) => m.id)
              : []
        }
        allowedCategories={
          pickerTarget && pickerTarget !== 'master'
            ? PLATFORM_CONTENT_RULES[pickerTarget].allowedMediaCategories
            : undefined
        }
        maxSelection={
          pickerTarget && pickerTarget !== 'master'
            ? PLATFORM_CONTENT_RULES[pickerTarget].maxAttachments
            : 20
        }
        onClose={() => setPickerTarget(null)}
        onConfirm={(assets) => {
          if (pickerTarget === 'master') {
            setMasterMedia(assets);
          } else if (pickerTarget) {
            updateVariantField(pickerTarget, { media: assets });
          }
        }}
      />

      {/* Revision History & Diff Drawer */}
      <RevisionHistoryPanel
        open={historyOpen}
        postId={post.id}
        activePlatform={activePlatform}
        currentPostTitle={title}
        currentPostCaption={masterCaption}
        currentVariantTitle={activeVariantForm?.title ?? null}
        currentVariantCaption={activeVariantForm?.caption ?? ''}
        refreshKey={historyRefreshKey}
        onClose={() => setHistoryOpen(false)}
        onRestorePostRevision={handleRestorePostRevision}
        onRestoreVariantRevision={handleRestoreVariantRevision}
      />
    </div>
  );
}
