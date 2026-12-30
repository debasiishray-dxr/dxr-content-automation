'use client';

import { UpdateBrandProfileSchema } from '@dxr/shared';
import { Loader2, Save } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { PageHeader } from '@/components/page-header';
import { Alert } from '@/components/ui/alert';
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
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    api
      .getBrand()
      .then((profile) => {
        if (!active) return;
        setForm({
          brandName: profile.brandName,
          tagline: profile.tagline ?? '',
          description: profile.description ?? '',
          primaryWebsiteUrl: profile.primaryWebsiteUrl ?? '',
          defaultTone: profile.defaultTone ?? '',
          primaryLanguage: profile.primaryLanguage,
          timezone: profile.timezone,
          contentGuidelines: profile.contentGuidelines ?? '',
          primaryColor: profile.brandColors?.primary ?? '#0F766E',
        });
        setUpdatedAt(profile.updatedAt);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof ApiError ? err.message : 'Unable to load brand profile.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSuccess(null);

    const payload = {
      brandName: form.brandName,
      tagline: form.tagline,
      description: form.description,
      primaryWebsiteUrl: form.primaryWebsiteUrl,
      defaultTone: form.defaultTone,
      primaryLanguage: form.primaryLanguage,
      timezone: form.timezone,
      contentGuidelines: form.contentGuidelines,
      brandColors: /^#[0-9a-fA-F]{6}$/.test(form.primaryColor.trim())
        ? { primary: form.primaryColor.trim() }
        : null,
    };

    const parsed = UpdateBrandProfileSchema.safeParse(payload);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Please review the highlighted fields.');
      return;
    }

    setSaving(true);
    try {
      const updated = await api.updateBrand(parsed.data);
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
        description="Define the voice, locale, and editorial guardrails for DXR SocialFlow AI."
        actions={
          updatedAt ? (
            <span className="text-xs font-mono text-[var(--text-muted)]">
              Updated {formatDateTime(updatedAt)}
            </span>
          ) : null
        }
      />

      {error && <Alert tone="danger">{error}</Alert>}
      {success && <Alert tone="success">{success}</Alert>}

      <form onSubmit={handleSubmit} className="surface-card space-y-6 rounded-2xl p-5 sm:p-7">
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
                  onChange={(e) => setForm((f) => ({ ...f, primaryWebsiteUrl: e.target.value }))}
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
                  Default Tone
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
                  Timezone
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
                Primary Accent Color (Hex)
              </label>
              <div className="flex items-center gap-3">
                <input
                  type="color"
                  aria-label="Pick primary accent color"
                  value={
                    /^#[0-9a-fA-F]{6}$/.test(form.primaryColor) ? form.primaryColor : '#0F766E'
                  }
                  onChange={(e) => setForm((f) => ({ ...f, primaryColor: e.target.value }))}
                  className="h-10 w-12 cursor-pointer rounded-lg border border-[var(--border-subtle)] bg-transparent p-1"
                />
                <Input
                  id="brand-color"
                  value={form.primaryColor}
                  onChange={(e) => setForm((f) => ({ ...f, primaryColor: e.target.value }))}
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
                Content Guidelines
              </label>
              <Textarea
                id="brand-guidelines"
                placeholder="Topics to emphasize, phrases to avoid, formatting preferences…"
                value={form.contentGuidelines}
                onChange={(e) => setForm((f) => ({ ...f, contentGuidelines: e.target.value }))}
                maxLength={4000}
              />
            </div>

            <div className="flex justify-end border-t border-[var(--border-subtle)] pt-5">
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
    </div>
  );
}
