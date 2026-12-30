'use client';

import { LoginSchema } from '@dxr/shared';
import { Eye, EyeOff, Loader2, Shield } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import { ThemeToggle } from '@/components/theme-toggle';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/field';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { createDemoAuthSession } from '@/lib/demo-data';
import { IS_DEMO_MODE } from '@/lib/demo-mode';

export default function LoginPage() {
  const router = useRouter();
  const { auth, loading, setAuth } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && auth) {
      router.replace('/');
    }
  }, [loading, auth, router]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (IS_DEMO_MODE) {
      setAuth(createDemoAuthSession());
      router.replace('/');
      return;
    }

    const parsed = LoginSchema.safeParse({ email, password });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Enter valid credentials.');
      return;
    }

    setSubmitting(true);
    try {
      const session = await api.login(parsed.data);
      setAuth(session);
      router.replace('/');
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.statusCode === 429) {
          setError('Too many login attempts. Please wait a minute and try again.');
        } else {
          setError(err.message);
        }
      } else {
        setError('Unable to sign in. Check that the API server is running.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg-canvas)]">
      <header className="flex items-center justify-between px-6 py-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--accent)] text-[var(--accent-fg)]">
            <Shield className="h-4 w-4" aria-hidden="true" />
          </div>
          <span className="text-sm font-semibold tracking-tight text-[var(--text-primary)]">
            DXR SocialFlow AI
          </span>
        </div>
        <ThemeToggle compact />
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-12">
        <div className="w-full max-w-md space-y-6">
          <div className="surface-card rounded-2xl p-6 sm:p-8">
            <div className="mb-6 space-y-2">
              <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
                {IS_DEMO_MODE ? 'Interactive Demo Preview' : 'Administrator Sign In'}
              </h1>
              <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
                {IS_DEMO_MODE
                  ? 'This Cloudflare Pages build runs in isolated browser-only demo mode with sample data. Real authentication and backend actions are disabled.'
                  : 'Private, single-administrator access for DXR SocialFlow AI. Public registration is disabled.'}
              </p>
            </div>

            {IS_DEMO_MODE && (
              <div className="mb-5">
                <Button
                  type="button"
                  size="lg"
                  className="w-full"
                  onClick={() => {
                    setAuth(createDemoAuthSession());
                    router.replace('/');
                  }}
                >
                  Enter Demo Preview
                </Button>
              </div>
            )}

            {error && (
              <Alert tone="danger" className="mb-5">
                {error}
              </Alert>
            )}

            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              <div className="space-y-1.5">
                <label
                  htmlFor="login-email"
                  className="block text-sm font-medium text-[var(--text-primary)]"
                >
                  Administrator Email
                </label>
                <Input
                  id="login-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  placeholder="admin@dxr.local"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  disabled={submitting}
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="login-password"
                  className="block text-sm font-medium text-[var(--text-primary)]"
                >
                  Password
                </label>
                <div className="relative">
                  <Input
                    id="login-password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    placeholder="Enter your password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    disabled={submitting}
                    className="pr-11"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2 top-1/2 -translate-y-1/2 inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              <Button type="submit" size="lg" className="mt-2 w-full" disabled={submitting}>
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    Signing in…
                  </>
                ) : (
                  'Sign in to Workspace'
                )}
              </Button>
            </form>
          </div>

          <p className="text-center text-xs text-[var(--text-muted)]">
            Protected by Argon2id password hashing, hashed HttpOnly sessions, and login rate
            limiting.
          </p>
        </div>
      </main>
    </div>
  );
}
