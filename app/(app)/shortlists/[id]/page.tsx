'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { api, ApiError } from '@/lib/client/api';
import { useShortlists } from '@/components/ShortlistProviders';
import { Avatar } from '@/components/Avatar';
import { Sheet } from '@/components/Sheet';

type Person = {
  id: string;
  full_name: string;
  avatar_url: string | null;
  current_title: string | null;
  current_company: string | null;
  city: string | null;
  state: string | null;
};
type Detail = { id: string; name: string; people: Person[] };

export default function ShortlistPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { rename, remove, toggle } = useShortlists();

  const [data, setData] = useState<Detail | null>(null);
  const [state, setState] = useState<'loading' | 'done' | 'missing' | 'error'>('loading');
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    setState('loading');
    api<Detail>(`/api/shortlists/${id}`)
      .then((d) => {
        setData(d);
        setName(d.name);
        setState('done');
      })
      .catch((e) => {
        if (e instanceof ApiError && e.status === 404) setState('missing');
        else {
          setError(e.message);
          setState('error');
        }
      });
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  async function saveName(e: React.FormEvent) {
    e.preventDefault();
    const n = name.trim();
    if (!n || !data) return;
    setError('');
    try {
      await rename(data.id, n);
      setData({ ...data, name: n });
      setEditing(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not rename the list.');
    }
  }

  async function onDelete() {
    try {
      await remove(id);
      router.push('/shortlists');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not delete the list.');
      setConfirmDelete(false);
    }
  }

  async function onRemovePerson(personId: string) {
    if (!data) return;
    const before = data;
    setData({ ...data, people: data.people.filter((p) => p.id !== personId) });
    try {
      await toggle(id, personId, false);
    } catch (e) {
      setData(before);
      setError(e instanceof Error ? e.message : 'Could not remove that person.');
    }
  }

  return (
    <div className="pt-6">
      <Link href="/shortlists" className="-ml-2 rounded-full px-2 py-1 text-sm text-accent hover:bg-accent/5">
        ‹ Shortlists
      </Link>

      {state === 'loading' && <div className="mt-6 h-40 animate-pulse rounded-2xl bg-surface" aria-label="Loading" />}

      {state === 'missing' && (
        <div className="mt-10 rounded-3xl bg-surface px-6 py-10 text-center">
          <p className="text-lg font-medium">Shortlist not found</p>
          <p className="mt-2 text-muted">It may have been deleted.</p>
        </div>
      )}

      {state === 'error' && (
        <div className="mt-10 rounded-3xl bg-surface px-6 py-10 text-center" role="alert">
          <p className="text-lg font-medium">Something went wrong</p>
          <p className="mt-2 text-muted">{error}</p>
          <button onClick={load} className="mt-5 rounded-full bg-accent px-5 py-2.5 text-sm font-medium text-white">
            Try again
          </button>
        </div>
      )}

      {state === 'done' && data && (
        <>
          <header className="mt-4 flex flex-wrap items-center gap-3">
            {editing ? (
              <form onSubmit={saveName} className="flex flex-1 gap-2">
                <input
                  autoFocus
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={80}
                  aria-label="List name"
                  className="min-w-0 flex-1 rounded-full border border-line px-4 py-2 text-lg outline-none focus:border-accent focus:ring-4 focus:ring-accent/15"
                />
                <button className="rounded-full bg-accent px-4 py-2 text-sm font-medium text-white">Save</button>
                <button
                  type="button"
                  onClick={() => {
                    setEditing(false);
                    setName(data.name);
                  }}
                  className="rounded-full px-3 py-2 text-sm text-muted hover:bg-surface"
                >
                  Cancel
                </button>
              </form>
            ) : (
              <>
                <h1 className="min-w-0 flex-1 truncate text-3xl font-semibold tracking-tight">{data.name}</h1>
                <button onClick={() => setEditing(true)} className="rounded-full px-3 py-1.5 text-sm text-accent hover:bg-accent/5">
                  Rename
                </button>
                <button onClick={() => setConfirmDelete(true)} className="rounded-full px-3 py-1.5 text-sm text-danger hover:bg-danger/5">
                  Delete
                </button>
              </>
            )}
          </header>
          {error && <p className="mt-3 text-sm text-danger" role="alert">{error}</p>}

          <p className="mt-4 text-sm text-muted">
            {data.people.length === 1 ? '1 person' : `${data.people.length} people`}
          </p>

          {data.people.length === 0 ? (
            <div className="mt-4 rounded-3xl bg-surface px-6 py-10 text-center">
              <p className="text-lg font-medium">No one on this list yet</p>
              <p className="mx-auto mt-2 max-w-sm text-muted">
                <Link href="/" className="text-accent hover:underline">Search</Link> and tap{' '}
                <span className="font-medium text-ink">Shortlist</span> on anyone you like.
              </p>
            </div>
          ) : (
            <ul className="mt-2 divide-y divide-line/60">
              {data.people.map((p) => (
                <li key={p.id} className="flex items-center gap-2 rounded-2xl hover:bg-surface">
                  <Link href={`/people/${p.id}`} className="flex min-w-0 flex-1 items-center gap-4 px-3 py-3 sm:px-4">
                    <Avatar src={p.avatar_url} name={p.full_name} size={44} />
                    <div className="min-w-0">
                      <p className="truncate font-medium">{p.full_name}</p>
                      <p className="truncate text-sm text-muted">
                        {p.current_title}
                        {p.current_company ? ` at ${p.current_company}` : ''}
                        {p.city ? ` · ${p.city}` : ''}
                      </p>
                    </div>
                  </Link>
                  <button
                    onClick={() => onRemovePerson(p.id)}
                    aria-label={`Remove ${p.full_name} from this list`}
                    className="mr-3 shrink-0 rounded-full px-3 py-1.5 text-sm text-muted hover:bg-white hover:text-danger sm:mr-4"
                  >
                    Remove
                  </button>
                </li>
              ))}
            </ul>
          )}

          <Sheet open={confirmDelete} onClose={() => setConfirmDelete(false)} title={`Delete “${data.name}”?`}>
            <p className="text-muted">The list will be deleted. The candidates on it aren't affected.</p>
            <div className="mt-6 flex gap-2">
              <button onClick={() => setConfirmDelete(false)} className="flex-1 rounded-full border border-line py-2.5 font-medium hover:bg-surface">
                Cancel
              </button>
              <button onClick={onDelete} className="flex-1 rounded-full bg-danger py-2.5 font-medium text-white">
                Delete
              </button>
            </div>
          </Sheet>
        </>
      )}
    </div>
  );
}