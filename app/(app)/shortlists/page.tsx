'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useShortlists } from '@/components/ShortlistProviders';

export default function ShortlistsPage() {
  const { lists, refresh, create } = useShortlists();
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    refresh().catch(() => {});
  }, [refresh]);

  async function onCreate(e: React.FormEvent) {
    e.preventDefault();
    const n = name.trim();
    if (!n) return;
    setBusy(true);
    setError('');
    try {
      await create(n);
      setName('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not create the list.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="pt-8">
      <h1 className="text-3xl font-semibold tracking-tight">Shortlists</h1>

      <form onSubmit={onCreate} className="mt-6 flex gap-2">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={80}
          placeholder="New list name"
          aria-label="New list name"
          className="min-w-0 flex-1 rounded-full border border-line px-4 py-2.5 outline-none focus:border-accent focus:ring-4 focus:ring-accent/15"
        />
        <button
          disabled={busy || !name.trim()}
          className="shrink-0 rounded-full bg-accent px-5 py-2.5 text-sm font-medium text-white hover:bg-accent-hover disabled:opacity-40"
        >
          {busy ? 'Creating…' : 'Create'}
        </button>
      </form>
      {error && <p className="mt-3 text-sm text-danger" role="alert">{error}</p>}

      {lists === null ? (
        <div className="mt-6 h-40 animate-pulse rounded-2xl bg-surface" aria-label="Loading" />
      ) : lists.length === 0 ? (
        <div className="mt-6 rounded-3xl bg-surface px-6 py-10 text-center">
          <p className="text-lg font-medium">No shortlists yet</p>
          <p className="mx-auto mt-2 max-w-sm text-muted">
            Create one above, or tap <span className="font-medium text-ink">Shortlist</span> on any candidate.
          </p>
        </div>
      ) : (
        <ul className="mt-6 divide-y divide-line/60 rounded-2xl border border-line">
          {lists.map((l) => (
            <li key={l.id}>
              <Link href={`/shortlists/${l.id}`} className="flex items-center justify-between gap-3 px-4 py-4 transition hover:bg-surface">
                <span className="truncate font-medium">{l.name}</span>
                <span className="shrink-0 text-sm text-muted">
                  {l.candidate_ids.length === 1 ? '1 person' : `${l.candidate_ids.length} people`} ›
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}