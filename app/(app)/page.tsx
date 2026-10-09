'use client';

import Link from 'next/link';
import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { api, ApiError } from '@/lib/client/api';
import { supabase } from '@/lib/supabase/browser';
import { usePlan, type Plan } from '@/components/AppShell';
import { HudBackground } from '@/components/Hudbackground';
import { HeroHeading } from '@/components/Heroheading';
import { Composer } from '@/components/search/Composer';
import { SearchMap } from '@/components/search/Searchmap';
import { FilterChips } from '@/components/search/FilterChips';
import { CandidateCard } from '@/components/search/CandidateCard';
import { PersonDetail } from '@/components/PersonDetail';
import { EmptyState, ErrorState, LimitNotice, ResultsSkeleton } from '@/components/search/ResultStates';
import type { Filters, SavedBrief, SearchResult, Vocabulary } from '@/lib/client/types';

const LAST_SEARCH_KEY = 'last-search';

const EXAMPLES = [
  'Senior React engineers in New York who have worked at a startup',
  'Product designers in San Francisco who are open to work',
  'Machine learning engineers who studied at Stanford',
];

export default function Page() {
  return (
    <Suspense>
      <SearchScreen />
    </Suspense>
  );
}

function SearchScreen() {
  const router = useRouter();
  const searchId = useSearchParams().get('search');
  const { plan, setPlan, refreshPlan, openUpgrade, signedIn, requireLogin } = usePlan();

  const [brief, setBrief] = useState('');
  const [refine, setRefine] = useState('');
  const [result, setResult] = useState<SearchResult | null>(null);
  const [status, setStatus] = useState<'idle' | 'thinking' | 'filtering' | 'done' | 'error'>(
    searchId ? 'filtering' : 'idle'
  );
  const [error, setError] = useState('');
  const [limitHit, setLimitHit] = useState(false);
  const [page, setPage] = useState(1);
  const [more, setMore] = useState<'idle' | 'loading' | 'error'>('idle');
  const [vocab, setVocab] = useState<Vocabulary | null>(null);
  const [saved, setSaved] = useState<SavedBrief[]>([]);
  const [savedThis, setSavedThis] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [lastRequest, setLastRequest] = useState<{ brief: string; filters?: Filters } | null>(null);
  const [exampleIndex, setExampleIndex] = useState(0);
  const [lastSearchId, setLastSearchId] = useState<string | null>(null);

  // Guests make no API calls; load these once signed in.
  useEffect(() => {
    if (!signedIn) {
      setSaved([]);
      return;
    }
    api<Vocabulary>('/api/vocabulary').then(setVocab).catch(() => {});
    api<SavedBrief[]>('/api/saved-briefs').then(setSaved).catch(() => {});
  }, [signedIn]);

    // Restore a search from the URL (e.g. after Back). Paging never uses a search.
  useEffect(() => {
    if (!searchId) {
      setResult(null);
      setStatus('idle');
      setSelectedId(null);
      return;
    }
    if (result?.search_id === searchId) return;
    setStatus('filtering');
    setLimitHit(false); // ← ADD THIS LINE
    api<SearchResult>(`/api/search/${searchId}?page=1`)
      .then((r) => showResult(r, r.brief))
      .catch((e) => {
        setError(e.message);
        setStatus('error');
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchId]);

  function showResult(r: SearchResult, forBrief: string) {
    setResult({ ...r, brief: forBrief });
    setBrief(forBrief);
    setPage(1);
    setMore('idle');
    setStatus('done');
    // Desktop: open the best match in the side panel.
    const wide = typeof window !== 'undefined' && window.matchMedia('(min-width: 1024px)').matches;
    setSelectedId(wide && r.results[0] ? r.results[0].id : null);
  }

  async function run(nextBrief: string, filters?: Filters) {
    // Not signed in yet → ask, then run this exact search.
    const { data } = await supabase.auth.getSession();
    if (!data.session) {
      requireLogin(() => run(nextBrief, filters), nextBrief);
      return;
    }

    setLastRequest({ brief: nextBrief, filters });
    setStatus(filters ? 'filtering' : 'thinking');
    setError('');
    setLimitHit(false);
    setSavedThis(false);
    try {
      const r = await api<SearchResult>('/api/search', {
        method: 'POST',
        body: JSON.stringify(filters ? { brief: nextBrief, filters } : { brief: nextBrief }),
      });
      showResult(r, nextBrief);
      setRefine('');
      const remaining = r.searches_remaining ?? null;
      setPlan({ plan: remaining === null ? 'paid' : 'free', searches_remaining: remaining } as Plan);
      router.replace(`/?search=${r.search_id}`, { scroll: false });
      try {
        localStorage.setItem(LAST_SEARCH_KEY, JSON.stringify({ user: data.session.user.id, id: r.search_id }));
      } catch {}
    } catch (e) {
      if (e instanceof ApiError && e.status === 402) {
        try {
          const last = JSON.parse(localStorage.getItem(LAST_SEARCH_KEY) ?? 'null');
          setLastSearchId(last?.user === data.session.user.id ? last.id : null);
        } catch {
          setLastSearchId(null);
        }
        setLimitHit(true);
        setStatus(result ? 'done' : 'idle');
        refreshPlan().catch(() => {});
      } else {
        setError(e instanceof Error ? e.message : 'Something went wrong.');
        setStatus('error');
      }
    }
  }

  function runRefine() {
    if (!result) return;
    const combined = `${result.brief.replace(/[.\s]+$/, '')}. ${refine.trim()}`;
    if (combined.length > 500) {
      setError('That brief is getting long. Start a new search instead.');
      return;
    }
    run(combined);
  }

  async function loadMore() {
    if (!result) return;
    setMore('loading');
    try {
      const r = await api<SearchResult>(`/api/search/${result.search_id}?page=${page + 1}`);
      setResult({ ...result, results: [...result.results, ...r.results] });
      setPage(page + 1);
      setMore('idle');
    } catch {
      setMore('error');
    }
  }

  async function saveSearch() {
    if (!result) return;
    try {
      const r = await api<{ id: string }>('/api/saved-briefs', {
        method: 'POST',
        body: JSON.stringify({ brief: result.brief, filters: result.filters }),
      });
      setSavedThis(true);
      setSaved((list) => [
        { id: r.id, brief: result.brief, filters: result.filters, created_at: new Date().toISOString() },
        ...list,
      ]);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save this search.');
    }
  }

  const loading = status === 'thinking' || status === 'filtering';
  const isIdle = status === 'idle' && !result;
  const free = plan?.plan === 'free';

  // ---------- Start screen: public, centered search box ----------
  if (isIdle) {
    return (
      <div className="relative isolate mx-auto max-w-3xl pb-10 pt-14 sm:pt-20">
        <HudBackground />

        <HeroHeading />
        <p className="mt-6 text-center text-lg text-muted">
          Search 5,000 people in plain English. Every filter stays yours to edit.
        </p>

        <div className="mt-10">
          <Composer
            value={brief}
            onChange={setBrief}
            onSubmit={() => run(brief.trim())}
            loading={false}
            vocab={vocab}
            onExample={() => {
              setBrief(EXAMPLES[exampleIndex % EXAMPLES.length]);
              setExampleIndex((i) => i + 1);
            }}
          />
        </div>
        {limitHit ? (
          <LimitNotice
            onUpgrade={openUpgrade}
            onViewLast={lastSearchId ? () => router.push(`/?search=${lastSearchId}`) : undefined}
          />
        ) : (
          <PlanHint plan={plan} onUpgrade={openUpgrade} />
        )}

        {saved.length > 0 && (
          <div className="mt-14">
            <h2 className="text-sm font-medium text-muted">Saved searches</h2>
            <ul className="mt-3 divide-y divide-line/60 rounded-2xl bg-white ring-1 ring-black/[0.06]">
              {saved.map((s) => (
                <li key={s.id}>
                  <button
                    onClick={() => run(s.brief, s.filters)}
                    className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition hover:bg-surface"
                  >
                    <span className="truncate">{s.brief}</span>
                    <span className="shrink-0 text-sm font-medium text-accent">
                      Run{free ? ' · uses 1 search' : ''}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    );
  }

    // ---------- New search running: full-page map with the query ----------
  if (status === 'thinking') {
    return <SearchMap brief={lastRequest?.brief ?? brief} />;
  }

  // ---------- Searching / results: list on the left, profile on the right ----------
  return (
    <div className="pt-6 lg:grid lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:gap-8">
      <div className="min-w-0">
        <div className="flex items-start justify-end gap-3">
          <p className="max-w-[85%] whitespace-pre-wrap rounded-3xl rounded-br-lg bg-ink px-5 py-3 text-white">
            {lastRequest?.brief ?? result?.brief ?? brief}
          </p>
        </div>
        <div className="mt-2 text-right">
          <Link href="/" className="text-sm text-accent hover:underline">
            New search
          </Link>
        </div>

        {status === 'filtering' && <ResultsSkeleton />}

        {status === 'error' && (
          <ErrorState
            message={error}
            onRetry={() => (lastRequest ? run(lastRequest.brief, lastRequest.filters) : window.location.reload())}
          />
        )}

        {limitHit && <LimitNotice onUpgrade={openUpgrade} />}

        {status === 'done' && result && (
          <section aria-label="Results">
            <p className="mt-4 flex items-center gap-2 text-sm text-ink/80">
              <span className="grid h-5 w-5 place-items-center rounded-full bg-success text-[11px] text-white">✓</span>
              Here’s what I understood. Tap a filter to change it.
            </p>

            <div className="mt-3 rounded-3xl bg-white p-4 ring-1 ring-black/[0.06]">
              <FilterChips filters={result.filters} vocab={vocab} onChange={(f) => run(result.brief, f)} />
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm text-muted">
                  {result.total === 1 ? '1 person' : `${result.total.toLocaleString()} people`}
                  {free && ' · changing a filter runs a new search'}
                </p>
                <button
                  onClick={saveSearch}
                  disabled={savedThis}
                  className="rounded-full border border-line px-4 py-1.5 text-sm font-medium transition hover:bg-surface disabled:border-transparent disabled:text-success"
                >
                  {savedThis ? '✓ Saved' : 'Save search'}
                </button>
              </div>
            </div>

            {result.total === 0 ? (
              <EmptyState unsupported={result.filters.unsupported} />
            ) : (
              <ul className="mt-4 space-y-3">
                {result.results.map((c, i) => (
                  <CandidateCard
                    key={c.id}
                    c={c}
                    rank={i + 1}
                    filters={result.filters}
                    selected={selectedId === c.id}
                    onSelect={setSelectedId}
                  />
                ))}
              </ul>
            )}

            {result.results.length < result.total && (
              <div className="mt-6 text-center">
                <button
                  onClick={loadMore}
                  disabled={more === 'loading'}
                  className="rounded-full border border-line bg-white px-5 py-2.5 text-sm font-medium transition hover:bg-surface disabled:opacity-50"
                >
                  {more === 'loading'
                    ? 'Loading…'
                    : more === 'error'
                      ? "Couldn't load more. Try again"
                      : `Show more (${(result.total - result.results.length).toLocaleString()} left)`}
                </button>
              </div>
            )}
          </section>
        )}

        {(status === 'done' || status === 'error') && result && (
          <div className="sticky bottom-4 mt-6">
            <Composer
              compact
              value={refine}
              onChange={setRefine}
              onSubmit={runRefine}
              loading={loading}
              vocab={vocab}
              placeholder={free ? 'Refine your search… (uses 1 search)' : 'Refine your search…'}
            />
          </div>
        )}
      </div>

      <aside className="hidden lg:block" aria-label="Candidate profile">
        <div className="sticky top-20 max-h-[calc(100dvh-6rem)] overflow-y-auto rounded-3xl bg-white p-6 ring-1 ring-black/[0.06]">
          {selectedId ? (
            <PersonDetail key={selectedId} id={selectedId} onClose={() => setSelectedId(null)} />
          ) : (
            <div className="grid min-h-60 place-items-center text-center text-muted">
              <p>{loading ? 'Finding people…' : 'Select a candidate to see their profile.'}</p>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}

function PlanHint({ plan, onUpgrade }: { plan: Plan | null; onUpgrade: () => void }) {
  if (!plan || plan.plan === 'paid') return null;
  const left = plan.searches_remaining ?? 0;
  return (
    <p className="mt-4 text-center text-sm text-muted">
      {left > 0 ? (
        <>Free plan: {left} search left. Paging through results is free.</>
      ) : (
        <>
          You’ve used your free search.{' '}
          <button onClick={onUpgrade} className="font-medium text-accent hover:underline">
            Upgrade for unlimited searches
          </button>
        </>
      )}
    </p>
  );
}