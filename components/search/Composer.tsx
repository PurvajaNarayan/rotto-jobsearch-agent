'use client';

import { useEffect, useRef } from 'react';
import type { Vocabulary } from '@/lib/client/types';

type Props = {
  value: string;
  onChange: (v: string) => void;
  onSubmit: () => void;
  loading: boolean;
  vocab: Vocabulary | null;
  placeholder?: string;
  compact?: boolean; // the "Refine your search…" bar
};

export function Composer({ value, onChange, onSubmit, loading, vocab, placeholder, compact }: Props) {
  const ref = useRef<HTMLTextAreaElement>(null);

  // Grow with the text, up to a limit.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, compact ? 120 : 220)}px`;
  }, [value, compact]);

  const submit = () => {
    if (value.trim() && !loading) onSubmit();
  };
  const coverage = !compact && value.trim() ? briefCoverage(value, vocab) : null;

  return (
    <div className={`rounded-3xl bg-white ring-1 ring-black/5 ${compact ? 'p-1.5 shadow-lg' : 'p-3 shadow-[0_8px_30px_rgba(0,0,0,0.06)]'}`}>
      <div className="flex items-end gap-2 rounded-2xl border border-line py-2.5 pl-4 pr-2 transition focus-within:border-accent focus-within:ring-4 focus-within:ring-accent/15">
        <textarea
          ref={ref}
          rows={compact ? 1 : 3}
          value={value}
          maxLength={500}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              submit();
            }
          }}
          placeholder={placeholder ?? 'Describe who you’re looking for…'}
          aria-label={compact ? 'Refine your search' : "Describe who you're looking for"}
          className="flex-1 resize-none bg-transparent py-1 text-base leading-6 outline-none placeholder:text-muted/70"
        />
        <button
          type="button"
          onClick={submit}
          disabled={loading || !value.trim()}
          aria-label={compact ? 'Refine' : 'Search'}
          className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-accent text-white transition hover:bg-accent-hover disabled:opacity-30"
        >
          {loading ? (
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
          ) : (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M5 12h14M13 6l6 6-6 6" />
            </svg>
          )}
        </button>
      </div>
      {coverage && <Coverage coverage={coverage} />}
    </div>
  );
}

// ---- Live brief checklist (a hint for the recruiter; the LLM still decides the filters) ----

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const mentions = (text: string, term: string) =>
  new RegExp(`(^|[^a-z0-9+#])${escape(term.toLowerCase())}(?=$|[^a-z0-9+#])`).test(text);

function briefCoverage(brief: string, vocab: Vocabulary | null) {
  const t = brief.toLowerCase();
  const any = (terms: string[]) => terms.some((x) => mentions(t, x));

  const checks = [
    {
      label: 'Job title',
      ok: any([
        ...(vocab?.roles ?? []),
        'engineer', 'engineers', 'developer', 'developers', 'designer', 'designers', 'manager', 'managers',
        'scientist', 'scientists', 'recruiter', 'recruiters', 'executive', 'executives', 'pm', 'pms', 'ae', 'aes',
      ]),
    },
    { label: 'Location', ok: any([...(vocab?.cities ?? []), 'nyc', 'sf', 'la']) },
    {
      label: 'Education',
      ok: any([...(vocab?.degrees ?? []), 'phd', 'masters', 'master', 'bachelor', 'mba', 'studied', 'degree', 'university', 'stanford', 'mit']),
    },
    {
      label: 'Experience',
      ok: /\d+\s*\+?\s*(years?|yrs)/.test(t) || any(['junior', 'mid', 'senior', 'staff', 'startup', 'startups', 'enterprise', 'open to work']),
    },
    { label: 'Skills', ok: any(vocab?.skills ?? []) },
  ];
  return { checks, score: checks.filter((c) => c.ok).length };
}

function Coverage({ coverage }: { coverage: ReturnType<typeof briefCoverage> }) {
  const { checks, score } = coverage;
  const label = score >= 4 ? 'Excellent' : score === 3 ? 'Great' : score === 2 ? 'Good' : 'Add a role, a city or a skill';

  return (
    <div className="px-1 pb-0.5 pt-3">
      <div className="flex items-center gap-2 text-xs">
        <span className={score >= 2 ? 'font-medium text-success' : 'text-muted'}>{label}</span>
        <div className="flex gap-1" aria-hidden>
          {checks.map((_, i) => (
            <span key={i} className={`h-1.5 w-5 rounded-full ${i < score ? 'bg-success' : 'bg-line'}`} />
          ))}
        </div>
      </div>
      <ul className="mt-2 grid grid-cols-2 gap-1.5 sm:grid-cols-5">
        {checks.map((c) => (
          <li
            key={c.label}
            className={`flex items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-xs ${
              c.ok ? 'bg-success/10 text-success' : 'bg-surface text-muted'
            }`}
          >
            <span aria-hidden>{c.ok ? '✓' : '○'}</span>
            {c.label}
          </li>
        ))}
      </ul>
    </div>
  );
}