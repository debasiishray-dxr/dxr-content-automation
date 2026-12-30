'use client';

import type { HealthResponse } from '@dxr/shared';
import {
  Activity,
  FileText,
  Images,
  LayoutDashboard,
  Link2,
  LogOut,
  Menu,
  Palette,
  Settings,
  Shield,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { IS_DEMO_MODE } from '@/lib/demo-mode';
import { NAV_GROUPS, NAV_ITEMS, resolveNavItem, type NavItemConfig } from '@/lib/navigation';
import { cn } from '@/lib/utils';
import { ThemeToggle } from './theme-toggle';

const ICON_MAP: Record<NavItemConfig['iconKey'], typeof LayoutDashboard> = {
  overview: LayoutDashboard,
  drafts: FileText,
  media: Images,
  accounts: Link2,
  brand: Palette,
  audit: Activity,
  settings: Settings,
};

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { auth, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [health, setHealth] = useState<HealthResponse | 'error' | null>(null);

  useEffect(() => {
    if (IS_DEMO_MODE) return;
    let active = true;
    api
      .health()
      .then((res) => {
        if (active) setHealth(res);
      })
      .catch(() => {
        if (active) setHealth('error');
      });
    return () => {
      active = false;
    };
  }, [pathname]);

  useEffect(() => {
    if (!mobileOpen) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') setMobileOpen(false);
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileOpen]);

  async function handleSignOut() {
    await logout();
    router.replace('/login');
  }

  const currentNav = resolveNavItem(pathname);
  const apiStatusLabel = IS_DEMO_MODE
    ? 'Demo Preview'
    : health === null
      ? 'Checking API'
      : health === 'error'
        ? 'API Offline'
        : health.status === 'ok'
          ? 'API Online'
          : 'API Degraded';
  const apiStatusDot = IS_DEMO_MODE
    ? 'bg-amber-400'
    : health === null
      ? 'bg-slate-400'
      : health === 'error'
        ? 'bg-red-500'
        : health.status === 'ok'
          ? 'bg-emerald-400'
          : 'bg-amber-400';

  const navContent = (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-3 border-b border-[var(--border-subtle)] px-5 py-4">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--accent)] text-[var(--accent-fg)] shadow-sm">
          <Shield className="h-4 w-4" aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold tracking-tight text-[var(--text-primary)]">
            DXR SocialFlow AI
          </p>
          <p className="text-[11px] font-mono text-[var(--text-muted)]">Creator Studio · Admin</p>
        </div>
      </div>

      <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4" aria-label="Primary navigation">
        {NAV_GROUPS.map((group) => {
          const items = NAV_ITEMS.filter((item) => item.group === group.id);
          return (
            <div key={group.id} className="space-y-1">
              <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--text-muted)]">
                {group.label}
              </p>
              {items.map((item) => {
                const Icon = ICON_MAP[item.iconKey];
                const active =
                  item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    aria-current={active ? 'page' : undefined}
                    className={cn(
                      'flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors',
                      active
                        ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                        : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]',
                    )}
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span className="truncate">{item.label}</span>
                  </Link>
                );
              })}
            </div>
          );
        })}
      </nav>

      <div className="border-t border-[var(--border-subtle)] p-4">
        <div className="mb-3 flex items-center gap-3 min-w-0">
          <div
            aria-hidden="true"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-xs font-semibold text-[var(--text-primary)]"
          >
            {(auth?.user.displayName ?? 'DX').slice(0, 2).toUpperCase()}
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-[var(--text-primary)]">
              {auth?.user.displayName ?? 'DXR Administrator'}
            </p>
            <p className="truncate text-xs text-[var(--text-muted)]">{auth?.user.email}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleSignOut}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-sm font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
          Sign out
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[var(--bg-canvas)]">
      {/* Desktop sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-[var(--border-subtle)] bg-[var(--bg-surface)] lg:sticky lg:top-0 lg:block lg:h-screen">
        {navContent}
      </aside>

      {/* Mobile drawer overlay */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
        >
          <button
            type="button"
            aria-label="Close navigation menu"
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-[2px]"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 flex w-72 max-w-[85vw] flex-col border-r border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-2xl">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Close menu"
              className="absolute right-3 top-3 inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
            {navContent}
          </aside>
        </div>
      )}

      {/* Main area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/85 px-4 backdrop-blur-md sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] lg:hidden"
            >
              <Menu className="h-4 w-4" aria-hidden="true" />
            </button>
            <div className="flex items-center gap-2 min-w-0 text-sm">
              <span className="hidden text-[var(--text-muted)] sm:inline">DXR SocialFlow</span>
              <span className="hidden text-[var(--border-strong)] sm:inline">/</span>
              <span className="truncate font-medium text-[var(--text-primary)]">
                {currentNav.label}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <Link
              href="/settings"
              title="View system health in Settings"
              className="hidden items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-1 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] sm:inline-flex"
            >
              <span className={cn('h-2 w-2 rounded-full', apiStatusDot)} aria-hidden="true" />
              <span>{apiStatusLabel}</span>
            </Link>
            <ThemeToggle compact />
          </div>
        </header>

        {IS_DEMO_MODE && (
          <div
            role="status"
            className="border-b border-amber-500/30 bg-amber-500/10 px-4 py-2 text-center text-xs font-medium text-amber-200 sm:px-6 lg:px-8"
          >
            Interactive Demo Preview — sample data stored only in your browser session. Real
            authentication, file uploads, account connections, publishing, and AI generation are
            disabled.
          </div>
        )}

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
