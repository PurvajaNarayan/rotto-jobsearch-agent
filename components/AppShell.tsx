'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase/browser';
import { api } from '@/lib/client/api';
import { UpgradeDialog } from './UpgradeDialog';
import { ShortlistsProvider } from './ShortlistProviders';

export type Plan = { plan: 'free' | 'paid'; searches_remaining: number | null };

type PlanContextValue = {
  plan: Plan | null;
  setPlan: (p: Plan) => void;
  refreshPlan: () => Promise<void>;
  openUpgrade: () => void;
};

const PlanContext = createContext<PlanContextValue | null>(null);

export function usePlan() {
  const ctx = useContext(PlanContext);
  if (!ctx) throw new Error('usePlan must be used inside AppShell');
  return ctx;
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [upgradeOpen, setUpgradeOpen] = useState(false);

  const refreshPlan = useCallback(async () => {
    setPlan(await api<Plan>('/api/plan'));
  }, []);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (!data.session) return router.replace('/login');
      setReady(true);
      refreshPlan().catch(() => {});
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session) router.replace('/login');
    });
    return () => sub.subscription.unsubscribe();
  }, [router, refreshPlan]);

  if (!ready) {
    return (
      <div className="grid min-h-dvh place-items-center" aria-label="Loading">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-line border-t-accent" />
      </div>
    );
  }

    return (
    <PlanContext.Provider value={{ plan, setPlan, refreshPlan, openUpgrade: () => setUpgradeOpen(true) }}>
      <ShortlistsProvider>
        <TopBar plan={plan} onUpgrade={() => setUpgradeOpen(true)} />
        <main className="mx-auto w-full max-w-7xl px-4 pb-24 sm:px-6">{children}</main>
        <UpgradeDialog open={upgradeOpen} onClose={() => setUpgradeOpen(false)} />
      </ShortlistsProvider>
    </PlanContext.Provider>
  );
}

function TopBar({ plan, onUpgrade }: { plan: Plan | null; onUpgrade: () => void }) {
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
        <nav className="flex items-center gap-1">
          {navItem('/', 'Search')}
          {navItem('/shortlists', 'Shortlists')}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <PlanBadge plan={plan} onUpgrade={onUpgrade} />
          <button
            onClick={() => supabase.auth.signOut()}
            className="rounded-full px-3 py-1.5 text-sm text-muted hover:text-ink"
          >
            Sign out
          </button>
        </div>
      </div>
    </header>
  );
}

function PlanBadge({ plan, onUpgrade }: { plan: Plan | null; onUpgrade: () => void }) {
  if (!plan) return null;

  if (plan.plan === 'paid') {
    return (
      <span className="rounded-full bg-success/10 px-3 py-1 text-xs font-medium text-success">
        Paid plan
      </span>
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