import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

type BadgeTone = 'neutral' | 'success' | 'danger' | 'warning' | 'accent';

const TONE_CLASSES: Record<BadgeTone, string> = {
  neutral: 'border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]',
  success: 'border-emerald-500/25 bg-[var(--success-soft)] text-[var(--success)]',
  danger: 'border-red-500/25 bg-[var(--danger-soft)] text-[var(--danger)]',
  warning: 'border-amber-500/25 bg-[var(--warning-soft)] text-[var(--warning)]',
  accent: 'border-teal-500/25 bg-[var(--accent-soft)] text-[var(--accent)]',
};

export function Badge({
  children,
  tone = 'neutral',
  className,
}: {
  children: ReactNode;
  tone?: BadgeTone;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap',
        TONE_CLASSES[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}
