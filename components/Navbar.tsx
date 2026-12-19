'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { FloatingAssistantDrawer } from '@/components/AssistantChat';
import { useTheme } from '@/components/ThemeProvider';
import { signOutAction } from '@/app/auth/actions';

const NAV_ITEMS = [
  { href: '/', label: 'Today', short: 'Today' },
  { href: '/dashboard', label: 'Dashboard', short: 'Stats' },
  { href: '/schedule', label: 'Schedule', short: 'Schedule' },
  { href: '/assistant', label: 'Assistant', short: 'Ask BMS' },
  { href: '/profile', label: 'Profile', short: 'Profile' },
];

function NavIcon({ href }: { href: string }) {
  switch (href) {
    case '/':
      return (
        <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <rect x="3" y="4" width="18" height="18" rx="2" />
          <path d="M16 2v4M8 2v4M3 10h18" />
        </svg>
      );
    case '/dashboard':
      return (
        <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d="M3 3v18h18" />
          <path d="M18 17V9M13 17V5M8 17v-3" />
        </svg>
      );
    case '/schedule':
      return (
        <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <circle cx="12" cy="12" r="9" />
          <path d="M12 7v5l3 2" />
        </svg>
      );
    case '/assistant':
      return (
        <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
        </svg>
      );
    default:
      return (
        <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
          <circle cx="12" cy="7" r="4" />
        </svg>
      );
  }
}

export function Navbar({ userName }: { userName?: string | null }) {
  const pathname = usePathname();
  const router = useRouter();
  const { theme, toggleTheme } = useTheme();

  useEffect(() => {
    for (const item of NAV_ITEMS) {
      if (item.href !== pathname) {
        router.prefetch(item.href);
      }
    }
  }, [pathname, router]);

  return (
    <>
      {/* Top Corporate Trust Header */}
      <header className="sticky top-0 z-30 border-b border-white/15 bg-gradient-to-r from-[#1E3A8A] to-[#2563EB] text-white shadow-md backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="flex items-center gap-2.5 text-base font-bold tracking-tight text-white"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/20 text-xs font-extrabold text-white backdrop-blur-sm">
                BMS
              </span>
              <span className="sm:hidden">BMS</span>
              <span className="hidden sm:inline">Bunk Management System</span>
            </Link>
          </div>

          <div className="flex items-center gap-2">
            {userName && (
              <span className="hidden rounded-full bg-white/15 px-3 py-1 text-xs font-medium text-white/95 md:inline backdrop-blur-sm">
                {userName}
              </span>
            )}

            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle dark mode"
              className="flex items-center gap-1.5 rounded-lg border border-white/25 bg-white/10 px-2.5 py-1.5 text-xs font-medium text-white backdrop-blur-sm transition hover:bg-white/20"
            >
              {theme === 'dark' ? (
                <>
                  <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                    <circle cx="12" cy="12" r="4" />
                    <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
                  </svg>
                  <span>Light</span>
                </>
              ) : (
                <>
                  <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                    <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
                  </svg>
                  <span>Dark</span>
                </>
              )}
            </button>

            <form action={signOutAction}>
              <button
                type="submit"
                className="rounded-lg border border-white/25 bg-white/10 px-3 py-1.5 text-xs font-medium text-white backdrop-blur-sm transition hover:bg-white/20"
              >
                Sign out
              </button>
            </form>
          </div>
        </div>
      </header>

      {/* Mobile bottom glass navigation bar */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-white/50 bg-white/85 backdrop-blur-xl md:hidden dark:border-white/10 dark:bg-zinc-950/85"
      >
        {NAV_ITEMS.map((item) => {
          const active =
            item.href === '/'
              ? pathname === '/'
              : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              prefetch={true}
              className={`flex flex-col items-center justify-center gap-0.5 py-2 text-xs font-semibold transition ${
                active
                  ? 'text-[#2563EB] dark:text-[#60EFFF]'
                  : 'text-slate-600 dark:text-zinc-400'
              }`}
            >
              <span className="leading-none">
                <NavIcon href={item.href} />
              </span>
              <span>{item.short}</span>
            </Link>
          );
        })}
      </nav>
    </>
  );
}

export function AppShell({
  userName,
  children,
}: {
  userName?: string | null;
  children: React.ReactNode;
}) {
  const pathname = usePathname();

  return (
    <div className="flex min-h-screen flex-col">
      <Navbar userName={userName} />
      <div className="mx-auto flex w-full max-w-7xl flex-1 gap-6 px-4 py-6 pb-24 sm:px-6 md:pb-10">
        {/* Desktop Hybrid Glass Sidebar */}
        <aside className="hidden w-56 shrink-0 flex-col gap-2 md:flex">
          <div className="glass-card sticky top-20 flex flex-col gap-1.5 rounded-2xl p-3">
            <p className="px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
              Navigation
            </p>
            {NAV_ITEMS.map((item) => {
              const active =
                item.href === '/'
                  ? pathname === '/'
                  : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  prefetch={true}
                  className={`flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                    active
                      ? 'btn-corporate shadow-sm'
                      : 'text-slate-700 hover:bg-white/70 dark:text-zinc-300 dark:hover:bg-zinc-800/70'
                  }`}
                >
                  <NavIcon href={item.href} />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </div>
        </aside>

        <main className="min-w-0 flex-1">{children}</main>
      </div>
      {pathname !== '/assistant' && <FloatingAssistantDrawer />}
    </div>
  );
}
