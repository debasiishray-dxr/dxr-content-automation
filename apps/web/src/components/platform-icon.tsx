import type { Platform } from '@dxr/shared';
import { cn } from '@/lib/utils';

export function PlatformIcon({ platform, className }: { platform: Platform; className?: string }) {
  const wrapperBase =
    'inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-primary)]';

  switch (platform) {
    case 'INSTAGRAM':
      return (
        <span className={cn(wrapperBase, className)} aria-hidden="true">
          <svg
            viewBox="0 0 24 24"
            className="h-5 w-5"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
          >
            <rect x="3" y="3" width="18" height="18" rx="5" />
            <circle cx="12" cy="12" r="4" />
            <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
          </svg>
        </span>
      );
    case 'FACEBOOK':
      return (
        <span className={cn(wrapperBase, className)} aria-hidden="true">
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor">
            <path d="M13.5 21v-7.5H16l.4-3h-2.9V8.6c0-.9.3-1.5 1.5-1.5h1.5V4.4c-.3 0-1.2-.1-2.3-.1-2.3 0-3.8 1.4-3.8 4v2.2H8v3h2.4V21h3.1z" />
          </svg>
        </span>
      );
    case 'YOUTUBE':
      return (
        <span className={cn(wrapperBase, className)} aria-hidden="true">
          <svg
            viewBox="0 0 24 24"
            className="h-5 w-5"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
          >
            <rect x="2.5" y="5" width="19" height="14" rx="4" />
            <path d="M10 9.5l5 2.5-5 2.5v-5z" fill="currentColor" stroke="none" />
          </svg>
        </span>
      );
    case 'WHATSAPP_CHANNEL':
      return (
        <span className={cn(wrapperBase, className)} aria-hidden="true">
          <svg
            viewBox="0 0 24 24"
            className="h-5 w-5"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
          >
            <path d="M20 11.5a8 8 0 0 1-11.8 7l-4.2 1 1.1-4A8 8 0 1 1 20 11.5z" />
            <path
              d="M9.5 9.2c.2-.5.5-.5.8-.5h.5c.2 0 .4.1.5.4l.7 1.6c.1.2 0 .4-.1.6l-.4.4c-.1.1-.2.3-.1.5.4.8 1.1 1.5 1.9 1.9.2.1.4 0 .5-.1l.4-.4c.2-.2.4-.2.6-.1l1.5.7c.3.1.4.3.4.5v.5c0 .3 0 .6-.5.8-.6.3-1.6.4-3.1-.3-1.6-.7-2.9-2-3.7-3.6-.7-1.4-.7-2.5-.4-3.1z"
              strokeWidth="1.2"
            />
          </svg>
        </span>
      );
  }
}
