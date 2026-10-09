'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { supabase } from '@/lib/supabase/browser';
import { api } from '@/lib/client/api';
import { UpgradeDialog } from './UpgradeDialog';
import { ShortlistsProvider } from './ShortlistProviders';
import { Sheet } from './Sheet';
import { LoginForm } from './LoginForm';
import { Sparkle } from './HeroHeading';

export type Plan = { plan: 'free' | 'paid'; searches_remaining: number | null };

type ShellContextValue = {
  plan: Plan | null;
  setPlan: (p: Plan) => void;
  refreshPlan: () => Promise<void>;
  openUpgrade: () => void;
  signedIn: boolean;
  requireLogin: (then?: () => void, brief?: string) => void;
};

const ShellContext = createContext<ShellContextValue | null>(null);

export function usePlan() {
  const ctx = useContext(ShellContext);
  if (!ctx) throw new Error('usePlan must be used inside AppShell');
  return ctx;
}

const PUBLIC_PATHS = ['/'];

export function AppShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const isPublic = PUBLIC_PATHS.includes(pathname);

  const [ready, setReady] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const [loginOpen, setLoginOpen] = useState(false);
  const afterLogin = useRef<(() => void) | null>(null);
  const [pendingBrief, setPendingBrief] = useState<string | null>(null);

  const refreshPlan = useCallback(async () => {
    setPlan(await api<Plan>('/api/plan'));
  }, []);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      const has = !!data.session;
      setSignedIn(has);
      if (!has && !isPublic) return router.replace('/login'); // private pages still need sign-in
      setReady(true);
      if (has) refreshPlan().catch(() => {});
    });
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      setSignedIn(!!session);
      if (event === 'SIGNED_OUT') {
        setPlan(null);
        router.replace('/');
      }
    });
    return () => sub.subscription.unsubscribe();
  }, [router, refreshPlan, isPublic]);

  const requireLogin = useCallback((then?: () => void, brief?: string) => {
    afterLogin.current = then ?? null;
    setPendingBrief(brief ?? null);
    setLoginOpen(true);
  }, []);

  function onLoggedIn() {
    setLoginOpen(false);
    setSignedIn(true);
    refreshPlan().catch(() => {});
    const next = afterLogin.current;
    afterLogin.current = null;
    next?.(); // e.g. run the search they were trying to send
  }

  if (!ready) {
    return (
      <div className="grid min-h-dvh place-items-center" aria-label="Loading">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-line border-t-accent" />
      </div>
    );
  }

  return (
    <ShellContext.Provider
      value={{ plan, setPlan, refreshPlan, openUpgrade: () => setUpgradeOpen(true), signedIn, requireLogin }}
    >
      <ShortlistsProvider enabled={signedIn}>
        <TopBar plan={plan} signedIn={signedIn} onUpgrade={() => setUpgradeOpen(true)} onLogin={() => requireLogin()} />
        <main className="mx-auto w-full max-w-7xl px-4 pb-24 sm:px-6">{children}</main>
        <UpgradeDialog open={upgradeOpen} onClose={() => setUpgradeOpen(false)} />
                <Sheet
          open={loginOpen}
          onClose={() => setLoginOpen(false)}
          title={pendingBrief ? 'Log in to see your matches' : 'Welcome back'}
          bare
        >
          <div className="pt-2 text-center">
            <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-white shadow-sm ring-1 ring-black/5">
              <Sparkle className="h-6 w-6" />
            </span>
            <h2 className="mt-4 text-2xl font-semibold tracking-tight">
              {pendingBrief ? 'Log in to see your matches' : 'Welcome back'}
            </h2>
            <p className="mt-1.5 text-sm text-muted">
              {pendingBrief
                ? 'Your search is ready. It runs the moment you’re in.'
                : 'Log in to search 5,000 people in plain English.'}
            </p>
          </div>

          {pendingBrief && (
            <div className="mt-6 flex items-start gap-3 rounded-2xl bg-surface p-3.5">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-ink text-white">
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden>
                  <circle cx="10.5" cy="10.5" r="6" />
                  <path d="M15 15l5 5" />
                </svg>
              </span>
              <div className="min-w-0">
                <p className="text-xs font-medium uppercase tracking-wide text-muted">Your search</p>
                <p className="mt-0.5 line-clamp-2 text-sm text-ink">{pendingBrief}</p>
              </div>
            </div>
          )}

          <div className="mt-6">
            <LoginForm onSuccess={onLoggedIn} />
          </div>
        </Sheet>
      </ShortlistsProvider>
    </ShellContext.Provider>
  );
}

function TopBar({
  plan,
  signedIn,
  onUpgrade,
  onLogin,
}: {
  plan: Plan | null;
  signedIn: boolean;
  onUpgrade: () => void;
  onLogin: () => void;
}) {
  const pathname = usePathname();
  const navItem = (href: string, label: string) => {
    const active = href === '/' ? pathname === '/' : pathname.startsWith(href);
    return (
      <Link
        href={href}
        className={`rounded-full px-3 py-1.5 text-sm transition ${
          active ? 'bg-surface font-medium text-ink' : 'text-muted hover:text-ink'
        }`}
      >
        {label}
      </Link>
    );
  };

  return (
    <header className="sticky top-0 z-40 border-b border-black/5 bg-white/75 backdrop-blur-xl">
      <div className="mx-auto flex h-14 max-w-7xl items-center gap-2 px-4 sm:px-6">
          <Link href="/" className="mr-3 flex items-center gap-2" aria-label="Talent Search home">
          <span className="grid h-8 w-8 place-items-center rounded-xl bg-white shadow-sm ring-1 ring-black/5">
          <Sparkle className="h-4 w-4" />
          </span>
          <span className="hidden text-[15px] font-semibold tracking-tight sm:inline">Talent Search</span>
        </Link>

        {signedIn && (
          <nav className="flex items-center gap-1">
            {navItem('/', 'Search')}
            {navItem('/shortlists', 'Shortlists')}
          </nav>
        )}
        <div className="ml-auto flex items-center gap-2">
          {signedIn ? (
            <>
              <PlanBadge plan={plan} onUpgrade={onUpgrade} />
              <button
                onClick={() => supabase.auth.signOut()}
                className="rounded-full px-3 py-1.5 text-sm text-muted hover:text-ink"
              >
                Sign out
              </button>
            </>
          ) : (
            <button
              onClick={onLogin}
              className="rounded-full bg-ink px-4 py-1.5 text-sm font-medium text-white transition hover:bg-black"
            >
              Log in
            </button>
          )}
        </div>
      </div>
    </header>
  );
}

function PlanBadge({ plan, onUpgrade }: { plan: Plan | null; onUpgrade: () => void }) {
  if (!plan) return null;

  if (plan.plan === 'paid') {
    return (
      <span className="rounded-full bg-success/10 px-3 py-1 text-xs font-medium text-success">Paid plan</span>
    );
  }

  const left = plan.searches_remaining ?? 0;
  return (
    <div className="flex items-center gap-2">
      <span className="hidden text-xs text-muted sm:inline">
        {left > 0 ? `${left} free search left` : 'No free searches left'}
      </span>
      <button
        onClick={onUpgrade}
        className="rounded-full bg-accent px-3 py-1.5 text-xs font-medium text-white hover:bg-accent-hover"
      >
        Upgrade
      </button>
    </div>
  );
}