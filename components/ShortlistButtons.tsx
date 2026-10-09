'use client';

import { useState } from 'react';
import { useShortlists, type Shortlist } from './ShortlistProviders';
import { Sheet } from './Sheet';

type Props = { personId: string; personName: string; size?: 'sm' | 'lg' };

// Soft colour per list, so lists are easy to tell apart at a glance.
const TONES = [
  'bg-[#e8f1ff] text-[#0071e3]',
  'bg-[#e6f6ec] text-[#248a3d]',
  'bg-[#fff3e0] text-[#b45309]',
  'bg-[#f1ebff] text-[#6d28d9]',
  'bg-[#ffecef] text-[#be123c]',
];
const tone = (name: string) => TONES[[...name].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % TONES.length];

function Bookmark({ filled }: { filled: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden>
      <path d="M6 3.5h12v17l-6-4.2-6 4.2z" />
    </svg>
  );
}

function Check() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  );
}

export function ShortlistButton({ personId, personName, size = 'sm' }: Props) {
  const { lists, listsFor, toggle, create } = useShortlists();
  const [open, setOpen] = useState(false);
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');

  const onLists = listsFor(personId);
  const saved = onLists.length > 0;
  const label = !saved ? 'Save' : onLists.length === 1 ? onLists[0].name : `Saved to ${onLists.length} lists`;

  const trigger =
    size === 'lg'
      ? saved
        ? 'bg-accent/10 px-5 py-2.5 text-accent hover:bg-accent/15'
        : 'bg-ink px-5 py-2.5 text-white hover:bg-black'
      : saved
        ? 'bg-accent/10 px-3 py-1.5 text-sm text-accent hover:bg-accent/15'
        : 'px-3 py-1.5 text-sm ring-1 ring-line hover:bg-surface';

  function openSheet() {
    setNote('');
    setError('');
    setNewName('');
    setAdding(lists !== null && lists.length === 0); // no lists yet → go straight to naming one
    setOpen(true);
  }

  async function onToggle(list: Shortlist) {
    const add = !list.candidate_ids.includes(personId);
    setError('');
    try {
      await toggle(list.id, personId, add);
      setNote(add ? `Added to ${list.name}` : `Removed from ${list.name}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not update the list.');
    }
  }

  async function onCreate(e: React.FormEvent) {
    e.preventDefault();
    const name = newName.trim();
    if (!name || busy) return;
    setBusy(true);
    setError('');
    try {
      const list = await create(name);
      await toggle(list.id, personId, true);
      setNewName('');
      setAdding(false);
      setNote(`Added to ${name}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not create the list.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button
        onClick={openSheet}
        aria-label={saved ? `${personName} is saved. Change lists` : `Save ${personName} to a list`}
        className={`inline-flex max-w-[12rem] items-center gap-1.5 rounded-full font-medium transition ${trigger}`}
      >
        <Bookmark filled={saved} />
        <span className="truncate">{label}</span>
      </button>

      <Sheet open={open} onClose={() => setOpen(false)} title="Save to a list">
        <p className="-mt-2 mb-4 text-sm text-muted">
          Choose where to keep <span className="font-medium text-ink">{personName}</span>.
        </p>

        {lists === null ? (
          <div className="space-y-2" aria-label="Loading your lists">
            {[0, 1].map((i) => (
              <div key={i} className="flex animate-pulse items-center gap-3 px-3 py-2.5">
                <div className="h-10 w-10 rounded-xl bg-surface" />
                <div className="h-4 flex-1 rounded bg-surface" />
              </div>
            ))}
          </div>
        ) : (
          <ul className="-mx-1 space-y-0.5">
            {lists.map((l) => {
              const checked = l.candidate_ids.includes(personId);
              const count = l.candidate_ids.length;
              return (
                <li key={l.id}>
                  <button
                    onClick={() => onToggle(l)}
                    aria-pressed={checked}
                    className="flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left transition hover:bg-surface"
                  >
                    <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl text-sm font-semibold ${tone(l.name)}`}>
                      {l.name.charAt(0).toUpperCase()}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{l.name}</span>
                      <span className="block text-sm text-muted">{count === 1 ? '1 person' : `${count} people`}</span>
                    </span>
                    <span
                      className={`grid h-7 w-7 shrink-0 place-items-center rounded-full transition ${
                        checked ? 'bg-accent text-white' : 'text-transparent ring-2 ring-inset ring-line'
                      }`}
                    >
                      <Check />
                    </span>
                  </button>
                </li>
              );
            })}

            <li>
              {adding ? (
                <form onSubmit={onCreate} className="flex items-center gap-3 rounded-2xl bg-surface px-3 py-2">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white text-lg text-muted ring-1 ring-line">+</span>
                  <input
                    autoFocus
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    maxLength={80}
                    placeholder="Name your list, e.g. iOS hires"
                    aria-label="New list name"
                    className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted/70"
                  />
                  {newName.trim() && (
                    <button disabled={busy} className="shrink-0 rounded-full bg-ink px-4 py-2 text-sm font-medium text-white hover:bg-black disabled:opacity-50">
                      {busy ? 'Adding…' : 'Create'}
                    </button>
                  )}
                </form>
              ) : (
                <button
                  onClick={() => setAdding(true)}
                  className="flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left transition hover:bg-surface"
                >
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-dashed border-line text-xl text-muted">
                    +
                  </span>
                  <span className="font-medium text-accent">New list</span>
                </button>
              )}
            </li>
          </ul>
        )}

        <div className="mt-5 flex items-center gap-3 border-t border-line/60 pt-4">
          <p className={`min-w-0 flex-1 truncate text-sm ${error ? 'text-danger' : 'text-success'}`} aria-live="polite">
            {error || note}
          </p>
          <button
            onClick={() => setOpen(false)}
            className="shrink-0 rounded-full bg-ink px-6 py-2.5 text-sm font-medium text-white transition hover:bg-black"
          >
            Done
          </button>
        </div>
      </Sheet>
    </>
  );
}