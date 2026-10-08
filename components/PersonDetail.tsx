'use client';

import { useCallback, useEffect, useState } from 'react';
import { api, ApiError } from '@/lib/client/api';
import { Avatar } from '@/components/Avatar';
import { ShortlistButton } from '@/components/ShortlistButtons';
import type { CandidateSummary } from '@/lib/client/types';

type Experience = {
  title: string;
  company: string;
  company_logo_url: string | null;
  company_type: string | null;
  start_year: number | null;
  end_year: number | null;
};
type Education = { school: string; degree: string | null; field: string | null; graduation_year: number | null };
type Person = CandidateSummary & { experiences: Experience[]; education: Education[] };

const cap = (s: string | null) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : '');

export function PersonDetail({ id, onClose }: { id: string; onClose?: () => void }) {
  const [person, setPerson] = useState<Person | null>(null);
  const [state, setState] = useState<'loading' | 'done' | 'missing' | 'error'>('loading');
  const [error, setError] = useState('');

  const load = useCallback(() => {
    setState('loading');
    api<Person>(`/api/people/${encodeURIComponent(id)}`)
      .then((p) => {
        setPerson(p);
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

  if (state === 'loading') {
    return (
      <div className="animate-pulse" aria-label="Loading profile">
        <div className="flex gap-4">
          <div className="h-16 w-16 rounded-full bg-surface" />
          <div className="flex-1 space-y-3 pt-1">
            <div className="h-5 w-1/2 rounded bg-surface" />
            <div className="h-4 w-2/3 rounded bg-surface" />
          </div>
        </div>
        <div className="mt-8 h-24 rounded-2xl bg-surface" />
        <div className="mt-4 h-40 rounded-2xl bg-surface" />
      </div>
    );
  }

  if (state === 'missing') {
    return (
      <div className="rounded-3xl bg-surface px-6 py-10 text-center">
        <p className="text-lg font-medium">Candidate not found</p>
        <p className="mt-2 text-muted">This profile doesn't exist or was removed.</p>
      </div>
    );
  }

  if (state === 'error' || !person) {
    return (
      <div className="rounded-3xl bg-surface px-6 py-10 text-center" role="alert">
        <p className="text-lg font-medium">Something went wrong</p>
        <p className="mt-2 text-muted">{error}</p>
        <button onClick={load} className="mt-5 rounded-full bg-accent px-5 py-2.5 text-sm font-medium text-white">
          Try again
        </button>
      </div>
    );
  }

  return (
    <article>
      <header className="flex items-start gap-4">
        <Avatar src={person.avatar_url} name={person.full_name} size={64} />
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-semibold tracking-tight">{person.full_name}</h1>
          <p className="mt-0.5 text-ink/80">
            {person.current_title}
            {person.current_company ? ` @ ${person.current_company}` : ''}
          </p>
          <p className="mt-0.5 text-sm text-muted">{[person.city, person.state].filter(Boolean).join(', ')}</p>
        </div>
        {onClose && (
          <button
            onClick={onClose}
            aria-label="Close profile"
            className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-lg text-muted hover:bg-surface"
          >
            ×
          </button>
        )}
      </header>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <ShortlistButton personId={person.id} personName={person.full_name} size="lg" />
        {person.open_to_work && (
          <span className="rounded-full bg-success/10 px-3 py-1 text-sm font-medium text-success">Open to work</span>
        )}
      </div>

      <div className="mt-5 flex flex-wrap gap-1.5">
        {[cap(person.seniority), person.years_experience !== null ? `${person.years_experience} years of exp.` : '']
          .filter(Boolean)
          .map((t) => (
            <span key={t} className="rounded-lg bg-surface px-2.5 py-1 text-sm">{t}</span>
          ))}
        {person.skills.map((s) => (
          <span key={s} className="rounded-lg bg-surface px-2.5 py-1 text-sm">{s}</span>
        ))}
      </div>

      <Section title="Experience">
        <ul className="space-y-5">
          {person.experiences.map((e, i) => (
            <li key={i} className="flex gap-4">
              <Logo src={e.company_logo_url} name={e.company} />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                  <p className="font-medium">{e.title}</p>
                  <p className="text-sm text-muted">{e.start_year ?? '?'} – {e.end_year ?? 'Present'}</p>
                </div>
                <p className="text-sm text-ink/80">
                  {e.company}
                  {e.company_type && <span className="text-muted"> · {cap(e.company_type)}</span>}
                </p>
              </div>
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Education">
        <ul className="space-y-4">
          {person.education.map((ed, i) => (
            <li key={i}>
              <p className="font-medium">{ed.school}</p>
              <p className="text-sm text-muted">
                {[ed.degree, ed.field].filter(Boolean).join(', ')}
                {ed.graduation_year ? ` · ${ed.graduation_year}` : ''}
              </p>
            </li>
          ))}
        </ul>
      </Section>
    </article>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-8">
      <h2 className="text-sm font-medium text-muted">{title}</h2>
      <div className="mt-4">{children}</div>
    </section>
  );
}

function Logo({ src, name }: { src: string | null; name: string }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) {
    return (
      <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-surface text-sm font-medium text-muted">
        {name.charAt(0)}
      </div>
    );
  }
  // eslint-disable-next-line @next/next/no-img-element
  return (
    <img
      src={src}
      alt=""
      onError={() => setFailed(true)}
      className="h-11 w-11 shrink-0 rounded-xl border border-line bg-white object-contain p-1.5"
    />
  );
}