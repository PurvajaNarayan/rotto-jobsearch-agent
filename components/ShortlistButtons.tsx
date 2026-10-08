'use client';

import { useState } from 'react';
import { useShortlists } from '@/components/ShortlistProviders';
import { Sheet } from './Sheet';

type Props = { personId: string; personName: string; size?: 'sm' | 'lg' };

export function ShortlistButton({ personId, personName, size = 'sm' }: Props) {
  const { lists, listsFor, toggle, create } = useShortlists();
  const [open, setOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const onLists = listsFor(personId);
  const label =
    onLists.length === 0 ? 'Shortlist' : onLists.length === 1 ? `✓ ${onLists[0].name}` : `✓ On ${onLists.length} lists`;

  const base = 'max-w-[11rem] truncate rounded-full font-medium transition';
  const style =
    size === 'lg'
      ? onLists.length
        ? `${base} bg-accent/10 px-5 py-2.5 text-accent hover:bg-accent/15`
        : `${base} bg-accent px-5 py-2.5 text-white hover:bg-accent-hover`
      : onLists.length
        ? `${base} bg-accent/10 px-3 py-1.5 text-sm text-accent hover:bg-accent/15`
        : `${base} border border-line px-3 py-1.5 text-sm hover:bg-surface`;

  async function onToggle(listId: string, checked: boolean) {
    setError('');
    try {
      await toggle(listId, personId, checked);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not update the list.');
    }
  }

  async function onCreate(e: React.FormEvent) {
    e.preventDefault();
    const name = newName.trim();
    if (!name) return;
    setBusy(true);
    setError('');
    try {
      const list = await create(name);
      await toggle(list.id, personId, true);
      setNewName('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not create the list.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button onClick={() => setOpen(true)} className={style} aria-label={`Shortlist ${personName}`}>
        {label}
      </button>

      <Sheet open={open} onClose={() => setOpen(false)} title={`Shortlist ${personName}`}>
        {lists === null ? (
          <p className="text-muted">Loading your lists…</p>
        ) : lists.length === 0 ? (
          <p className="text-muted">You don't have any lists yet. Name one below.</p>
        ) : (
          <ul className="divide-y divide-line/60 rounded-2xl border border-line">
            {lists.map((l) => {
              const checked = l.candidate_ids.includes(personId);
              return (
                <li key={l.id}>
                  <label className="flex cursor-pointer items-center gap-3 px-4 py-3 hover:bg-surface">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) => onToggle(l.id, e.target.checked)}
                      className="h-5 w-5 accent-accent"
                    />
                    <span className="flex-1 truncate">{l.name}</span>
                    <span className="text-sm text-muted">{l.candidate_ids.length}</span>
                  </label>
                </li>
              );
            })}
          </ul>
        )}

        <form onSubmit={onCreate} className="mt-4 flex gap-2">
          <input
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            maxLength={80}
            placeholder="New list name"
            aria-label="New list name"
            className="min-w-0 flex-1 rounded-full border border-line px-4 py-2.5 outline-none focus:border-accent focus:ring-4 focus:ring-accent/15"
          />
          <button
            disabled={busy || !newName.trim()}
            className="shrink-0 rounded-full bg-accent px-4 py-2.5 text-sm font-medium text-white hover:bg-accent-hover disabled:opacity-40"
          >
            {busy ? 'Adding…' : 'Create & add'}
          </button>
        </form>

        {error && <p className="mt-3 text-sm text-danger" role="alert">{error}</p>}
      </Sheet>
    </>
  );
}