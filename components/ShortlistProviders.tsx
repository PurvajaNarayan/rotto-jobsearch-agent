'use client';

import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api } from '@/lib/client/api';

export type Shortlist = { id: string; name: string; created_at: string; candidate_ids: string[] };

type Value = {
  lists: Shortlist[] | null;
  refresh: () => Promise<void>;
  listsFor: (personId: string) => Shortlist[];
  create: (name: string) => Promise<Shortlist>;
  rename: (id: string, name: string) => Promise<void>;
  remove: (id: string) => Promise<void>;
  toggle: (listId: string, personId: string, on: boolean) => Promise<void>;
};

const ShortlistsContext = createContext<Value | null>(null);

export function useShortlists() {
  const ctx = useContext(ShortlistsContext);
  if (!ctx) throw new Error('useShortlists must be used inside ShortlistsProvider');
  return ctx;
}

export function ShortlistsProvider({ children, enabled = true }: { children: React.ReactNode; enabled?: boolean }) {
  const [lists, setLists] = useState<Shortlist[] | null>(null);

  const refresh = useCallback(async () => {
    setLists(await api<Shortlist[]>('/api/shortlists'));
  }, []);

    useEffect(() => {
    if (!enabled) {
      setLists(null);
      return;
    }
    refresh().catch(() => setLists([]));
  }, [refresh, enabled]);

  const listsFor = (personId: string) => (lists ?? []).filter((s) => s.candidate_ids.includes(personId));

  async function create(name: string) {
    const { id } = await api<{ id: string }>('/api/shortlists', { method: 'POST', body: JSON.stringify({ name }) });
    const list: Shortlist = { id, name, created_at: new Date().toISOString(), candidate_ids: [] };
    setLists((l) => [...(l ?? []), list]);
    return list;
  }

  async function rename(id: string, name: string) {
    await api(`/api/shortlists/${id}`, { method: 'PATCH', body: JSON.stringify({ name }) });
    setLists((l) => l?.map((s) => (s.id === id ? { ...s, name } : s)) ?? l);
  }

  async function remove(id: string) {
    await api(`/api/shortlists/${id}`, { method: 'DELETE' });
    setLists((l) => l?.filter((s) => s.id !== id) ?? l);
  }

  // Optimistic: update the UI first, roll back if the server refuses.
  async function toggle(listId: string, personId: string, on: boolean) {
    const apply = (state: boolean) =>
      setLists(
        (l) =>
          l?.map((s) =>
            s.id !== listId
              ? s
              : {
                  ...s,
                  candidate_ids: state
                    ? [...new Set([...s.candidate_ids, personId])]
                    : s.candidate_ids.filter((x) => x !== personId),
                }
          ) ?? l
      );
    apply(on);
    try {
      await api(`/api/shortlists/${listId}/people/${encodeURIComponent(personId)}`, {
        method: on ? 'POST' : 'DELETE',
      });
    } catch (e) {
      apply(!on);
      throw e;
    }
  }

  return (
    <ShortlistsContext.Provider value={{ lists, refresh, listsFor, create, rename, remove, toggle }}>
      {children}
    </ShortlistsContext.Provider>
  );
}