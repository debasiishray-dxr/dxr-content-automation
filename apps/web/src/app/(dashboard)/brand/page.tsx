'use client';

import { UpdateBrandProfileSchema } from '@dxr/shared';
import { Loader2, RefreshCw, Save, Sparkles } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { PageHeader } from '@/components/page-header';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input, Textarea } from '@/components/ui/field';
import { api, ApiError } from '@/lib/api';
import { formatDateTime } from '@/lib/utils';

interface FormState {
  brandName: string;
  tagline: string;
  description: string;
  primaryWebsiteUrl: string;
  defaultTone: string;
  primaryLanguage: string;
  timezone: string;
  contentGuidelines: string;
  primaryColor: string;
}

export default function BrandPage() {
  const [form, setForm] = useState<FormState>({
    brandName: '',
    tagline: '',
    description: '',
    primaryWebsiteUrl: '',
    defaultTone: '',
    primaryLanguage: 'en',
    timezone: 'UTC',
    contentGuidelines: '',
    primaryColor: '#0F766E',
  });
  const [initialSnapshot, setInitialSnapshot] = useState<string>('');
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const loadBrand = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const profile = await api.getBrand();
      const next: FormState = {
        brandName: profile.brandName,
        tagline: profile.tagline ?? '',
        description: profile.description ?? '',
        primaryWebsiteUrl: profile.primaryWebsiteUrl ?? '',
        defaultTone: profile.defaultTone ?? '',
        primaryLanguage: profile.primaryLanguage,
        timezone: profile.timezone,
        contentGuidelines: profile.contentGuidelines ?? '',
        primaryColor: profile.brandColors?.primary ?? '',
      };
      setForm(next);
      setInitialSnapshot(JSON.stringify(next));
      setUpdatedAt(profile.updatedAt);
    } catch (err) {
      setLoadError(err instanceof ApiError ? err.message : 'Unable to load brand profile.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadBrand();
  }, [loadBrand]);

  const isDirty = !loading && initialSnapshot !== '' && JSON.stringify(form) !== initialSnapshot;
  const previewHex = /^#[0-9a-fA-F]{6}$/.test(form.primaryColor.trim())
    ? form.primaryColor.trim().toUpperCase()
    : '#0F766E';

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSuccess(null);

    const trimmedColor = form.primaryColor.trim();
    if (trimmedColor && !/^#[0-9a-fA-F]{6}$/.test(trimmedColor)) {
      setError('Primary accent color must be a 6-digit hex code (e.g. #0F766E), or left blank.');
      return;
    }

    const payload = {
      brandName: form.brandName,
      tagline: form.tagline,
      description: form.description,
      primaryWebsiteUrl: form.primaryWebsiteUrl,
      defaultTone: form.defaultTone,
      primaryLanguage: form.primaryLanguage,
      timezone: form.timezone,
      contentGuidelines: form.contentGuidelines,
      brandColors: trimmedColor ? { primary: trimmedColor.toUpperCase() } : null,
    };

    const parsed = UpdateBrandProfileSchema.safeParse(payload);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Please review the highlighted fields.');
      return;
    }

    setSaving(true);
    try {
      const updated = await api.updateBrand(parsed.data);
      const savedForm: FormState = {
        ...form,
        brandName: updated.brandName,
        tagline: updated.tagline ?? '',
        description: updated.description ?? '',
        primaryWebsiteUrl: updated.primaryWebsiteUrl ?? '',
        defaultTone: updated.defaultTone ?? '',
        primaryLanguage: updated.primaryLanguage,
        timezone: updated.timezone,
        contentGuidelines: updated.contentGuidelines ?? '',
        primaryColor: updated.brandColors?.primary ?? '',
      };
      setForm(savedForm);
      setInitialSnapshot(JSON.stringify(savedForm));
      setUpdatedAt(updated.updatedAt);
      setSuccess('Brand profile saved and logged to the activity audit trail.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to save brand profile.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Brand Profile"
        description="Define DXR identity, brand voice, locale, and default content preferences."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {isDirty && <Badge tone="warning">Unsaved changes</Badge>}
            {updatedAt ? (
              <span className="text-xs font-mono text-[var(--text-muted)]">
                Updated {formatDateTime(updatedAt)}
              </span>
            ) : null}
          </div>
        }
      />

      {error && <Alert tone="danger">{error}</Alert>}
      {success && <Alert tone="success">{success}</Alert>}

      {loadError ? (
        <div className="surface-card space-y-4 rounded-2xl p-6">
          <Alert tone="danger">{loadError}</Alert>
          <Button variant="secondary" size="sm" onClick={() => void loadBrand()}>
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Retry loading brand profile
          </Button>
        </div>
      ) : (
        <div className="grid gap-6 xl:grid-cols-3">
          <form
            onSubmit={handleSubmit}
            className="surface-card space-y-6 rounded-2xl p-5 sm:p-7 xl:col-span-2"
          >
            {loading ? (
              <p className="text-sm text-[var(--text-muted)]">Loading brand profile…</p>
            ) : (
              <>
                <div className="grid gap-5 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="brand-name"
                      className="block text-sm font-medium text-[var(--text-primary)]"
                    >
                      Brand Name
                    </label>
                    <Input
                      id="brand-name"
                      value={form.brandName}
                      onChange={(e) => setForm((f) => ({ ...f, brandName: e.target.value }))}
                      required
                      maxLength={120}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="brand-url"
                      className="block text-sm font-medium text-[var(--text-primary)]"
                    >
                      Primary Website URL
                    </label>
                    <Input
                      id="brand-url"
                      type="url"
                      placeholder="https://example.com"
                      value={form.primaryWebsiteUrl}
                      onChange={(e) =>
                        setForm((f) => ({ ...f, primaryWebsiteUrl: e.target.value }))
                      }
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="brand-tagline"
                    className="block text-sm font-medium text-[var(--text-primary)]"
                  >
                    Tagline
                  </label>
                  <Input
                    id="brand-tagline"
                    value={form.tagline}
                    onChange={(e) => setForm((f) => ({ ...f, tagline: e.target.value }))}
                    maxLength={200}
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="brand-description"
                    className="block text-sm font-medium text-[var(--text-primary)]"
                  >
                    Brand Description
                  </label>
                  <Textarea
                    id="brand-description"
                    value={form.description}
                    onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                    maxLength={2000}
                  />
                </div>

                <div className="grid gap-5 sm:grid-cols-3">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="brand-tone"
                      className="block text-sm font-medium text-[var(--text-primary)]"
                    >
                      Brand Voice / Tone
                    </label>
                    <Input
                      id="brand-tone"
                      value={form.defaultTone}
                      onChange={(e) => setForm((f) => ({ ...f, defaultTone: e.target.value }))}
                      maxLength={120}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="brand-language"
                      className="block text-sm font-medium text-[var(--text-primary)]"
                    >
                      Primary Language
                    </label>
                    <Input
                      id="brand-language"
                      value={form.primaryLanguage}
                      onChange={(e) => setForm((f) => ({ ...f, primaryLanguage: e.target.value }))}
                      required
                      maxLength={20}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="brand-timezone"
                      className="block text-sm font-medium text-[var(--text-primary)]"
                    >
                      Timezone (IANA)
                    </label>
                    <Input
                      id="brand-timezone"
                      value={form.timezone}
                      onChange={(e) => setForm((f) => ({ ...f, timezone: e.target.value }))}
                      placeholder="UTC"
                      required
                      maxLength={64}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="brand-color"
                    className="block text-sm font-medium text-[var(--text-primary)]"
                  >
                    Primary Accent Color (Hex, optional)
                  </label>
                  <div className="flex items-center gap-3">
                    <input
                      type="color"
                      aria-label="Pick primary accent color"
                      value={previewHex}
                      onChange={(e) => setForm((f) => ({ ...f, primaryColor: e.target.value }))}
                      className="h-10 w-12 cursor-pointer rounded-lg border border-[var(--border-subtle)] bg-transparent p-1"
                    />
                    <Input
                      id="brand-color"
                      value={form.primaryColor}
                      onChange={(e) => setForm((f) => ({ ...f, primaryColor: e.target.value }))}
                      placeholder="#0F766E"
                      className="max-w-[160px] font-mono"
                      maxLength={7}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="brand-guidelines"
                    className="block text-sm font-medium text-[var(--text-primary)]"
                  >
                    Default Content Preferences & Guidelines
                  </label>
                  <Textarea
                    id="brand-guidelines"
                    placeholder="Topics to emphasize, phrases to avoid, hashtag preferences, formatting notes…"
                    value={form.contentGuidelines}
                    onChange={(e) => setForm((f) => ({ ...f, contentGuidelines: e.target.value }))}
                    maxLength={4000}
                  />
                </div>

                <div className="flex flex-col gap-3 border-t border-[var(--border-subtle)] pt-5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-h-[20px] text-sm">
                    {error && <span className="text-[var(--danger)]">{error}</span>}
                    {!error && success && <span className="text-[var(--success)]">{success}</span>}
                  </div>
                  <Button type="submit" disabled={saving}>
                    {saving ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        Saving…
                      </>
                    ) : (
                      <>
                        <Save className="h-4 w-4" aria-hidden="true" />
                        Save brand profile
                      </>
                    )}
                  </Button>
                </div>
              </>
            )}
          </form>

          {/* Live Brand Identity Preview (uses live form values only) */}
          <aside className="space-y-4">
            <div className="surface-card overflow-hidden rounded-2xl">
              <div className="h-2 w-full" style={{ backgroundColor: previewHex }} />
              <div className="space-y-4 p-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-[var(--text-muted)]">
                    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    Live Identity Card
                  </span>
                  <span className="font-mono text-[11px] text-[var(--text-muted)]">
                    {previewHex}
                  </span>
                </div>

                <div className="space-y-1">
                  <p className="text-lg font-semibold tracking-tight text-[var(--text-primary)]">
                    {form.brandName || 'Brand Name'}
                  </p>
                  <p className="text-sm text-[var(--text-secondary)]">
                    {form.tagline || 'Add a short creator tagline.'}
                  </p>
                </div>

                <dl className="space-y-2.5 border-t border-[var(--border-subtle)] pt-4 text-xs">
                  <div>
                    <dt className="text-[var(--text-muted)]">Brand Voice</dt>
                    <dd className="mt-0.5 font-medium text-[var(--text-primary)]">
                      {form.defaultTone || 'Not specified'}
                    </dd>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <dt className="text-[var(--text-muted)]">Language</dt>
                      <dd className="mt-0.5 font-mono text-[var(--text-primary)]">
                        {form.primaryLanguage || '—'}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[var(--text-muted)]">Timezone</dt>
                      <dd className="mt-0.5 truncate font-mono text-[var(--text-primary)]">
                        {form.timezone || '—'}
                      </dd>
                    </div>
                  </div>
                </dl>
              </div>
            </div>

            <div className="surface-card rounded-2xl p-5 text-xs leading-relaxed text-[var(--text-secondary)]">
              Changes saved here persist directly to PostgreSQL via{' '}
              <code className="font-mono text-[var(--text-primary)]">PATCH /api/v1/brand</code> and
              record a{' '}
              <code className="font-mono text-[var(--text-primary)]">BRAND_PROFILE_UPDATED</code>{' '}
              audit event.
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
