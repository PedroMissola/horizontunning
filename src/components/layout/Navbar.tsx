'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Gauge, LogOut, Menu, Shield, User, X } from 'lucide-react';
import { ThemeToggle } from './ThemeToggle';

interface SessionUser {
  id: string;
  name: string;
  username?: string | null;
  role: 'user' | 'admin';
}

const NAV_LINKS = [
  { href: '/', label: 'Início' },
  { href: '/cars', label: 'Catálogo' },
  { href: '/workbench', label: 'Bancada' },
  { href: '/garage', label: 'Garagem' },
];

export function Navbar() {
  const pathname = usePathname() || '/';
  const router = useRouter();
  const [user, setUser] = useState<SessionUser | null>(null);
  const [checkedSession, setCheckedSession] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const loadSession = useCallback(async () => {
    try {
      const res = await fetch('/api/me', { credentials: 'include', cache: 'no-store' });
      if (res.ok) {
        const data = (await res.json()) as { user?: SessionUser };
        setUser(data.user || null);
      } else {
        setUser(null);
      }
    } catch {
      setUser(null);
    } finally {
      setCheckedSession(true);
    }
  }, []);

  useEffect(() => {
    void loadSession();
  }, [loadSession, pathname]);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileOpen]);

  const handleLogout = async () => {
    setSigningOut(true);
    try {
      await fetch('/api/auth/sign-out', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: '{}',
      });
      setUser(null);
      router.push('/');
      router.refresh();
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link
          href="/"
          className="inline-flex min-h-10 items-center gap-2.5 font-semibold tracking-tight text-foreground"
        >
          <span
            className="inline-flex size-8 items-center justify-center rounded-md bg-primary text-primary-foreground"
            aria-hidden="true"
          >
            <Gauge className="size-4" />
          </span>
          <span className="text-base">Horizon Tuning</span>
        </Link>

        <nav aria-label="Principal" className="hidden items-center gap-1 md:flex">
          {NAV_LINKS.map((item) => {
            const active =
              item.href === '/'
                ? pathname === '/'
                : pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={`inline-flex min-h-10 items-center rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                  active
                    ? 'bg-muted text-foreground'
                    : 'text-muted-foreground hover:bg-muted/70 hover:text-foreground'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="hidden items-center gap-2 md:flex">
          <ThemeToggle />
          {checkedSession && user ? (
            <>
              <Link
                href="/profile"
                className="inline-flex min-h-10 items-center gap-2 rounded-md border border-border bg-card px-3 py-2 text-sm font-medium text-foreground hover:bg-muted"
              >
                {user.role === 'admin' ? (
                  <Shield className="size-4 text-primary-accessible" aria-hidden="true" />
                ) : (
                  <User className="size-4 text-muted-foreground" aria-hidden="true" />
                )}
                <span>{user.username || user.name}</span>
                {user.role === 'admin' ? (
                  <span className="rounded bg-primary/15 px-1.5 py-0.5 text-xs font-semibold text-primary-accessible">
                    Admin
                  </span>
                ) : null}
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                disabled={signingOut}
                aria-label="Sair da conta"
                className="inline-flex min-h-10 items-center gap-1.5 rounded-md border border-border bg-card px-3 py-2 text-sm font-medium text-foreground hover:bg-muted disabled:opacity-60"
              >
                <LogOut className="size-4" aria-hidden="true" />
                <span>Sair</span>
              </button>
            </>
          ) : (
            <Link
              href="/login"
              className="inline-flex min-h-10 items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90"
            >
              Entrar
            </Link>
          )}
        </div>

        <div className="flex items-center gap-2 md:hidden">
          <ThemeToggle />
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-controls="mobile-menu"
            aria-label={mobileOpen ? 'Fechar menu' : 'Abrir menu'}
            className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-md border border-border bg-card text-foreground hover:bg-muted"
          >
            {mobileOpen ? (
              <X className="size-5" aria-hidden="true" />
            ) : (
              <Menu className="size-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {mobileOpen ? (
        <nav
          id="mobile-menu"
          aria-label="Menu móvel"
          className="border-t border-border bg-card px-4 py-4 md:hidden"
        >
          <ul className="space-y-1">
            {NAV_LINKS.map((item) => {
              const active =
                item.href === '/'
                  ? pathname === '/'
                  : pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={active ? 'page' : undefined}
                    className={`flex min-h-11 items-center rounded-md px-3 text-sm font-medium ${
                      active
                        ? 'bg-muted text-foreground'
                        : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                    }`}
                  >
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>

          <div className="mt-4 border-t border-border pt-4">
            {checkedSession && user ? (
              <div className="space-y-2">
                <Link
                  href="/profile"
                  className="flex min-h-11 items-center gap-2 rounded-md border border-border bg-background px-3 text-sm font-medium text-foreground"
                >
                  <User className="size-4" aria-hidden="true" />
                  <span>{user.username || user.name}</span>
                  {user.role === 'admin' ? (
                    <span className="ml-auto rounded bg-primary/15 px-2 py-0.5 text-xs font-semibold text-primary-accessible">
                      Admin
                    </span>
                  ) : null}
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  disabled={signingOut}
                  className="flex min-h-11 w-full items-center justify-center gap-2 rounded-md border border-border bg-background px-3 text-sm font-medium text-foreground hover:bg-muted"
                >
                  <LogOut className="size-4" aria-hidden="true" />
                  <span>Sair</span>
                </button>
              </div>
            ) : (
              <Link
                href="/login"
                className="flex min-h-11 w-full items-center justify-center rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground"
              >
                Entrar
              </Link>
            )}
          </div>
        </nav>
      ) : null}
    </header>
  );
}
