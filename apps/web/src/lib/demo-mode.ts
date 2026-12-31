/**
 * Explicitly enabled static demo preview flag for Cloudflare Pages.
 *
 * Authentication bypass and in-memory sample data are strictly limited to builds
 * where NEXT_PUBLIC_DEMO_MODE === "true". Production builds leave this false.
 */
export const IS_DEMO_MODE = process.env.NEXT_PUBLIC_DEMO_MODE === 'true';

/**
 * Resolves the route for editing a content draft.
 * - Production: dynamic App Router route `/drafts/[id]`
 * - Static Demo Export: query-string route `/drafts/edit?id=...`
 */
export function draftHref(id: string): string {
  if (IS_DEMO_MODE) {
    return `/drafts/edit?id=${encodeURIComponent(id)}`;
  }
  return `/drafts/${encodeURIComponent(id)}`;
}
