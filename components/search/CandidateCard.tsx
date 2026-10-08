'use client';

import Link from 'next/link';
import { Avatar } from '@/components/Avatar';
import { ShortlistButton } from '@/components/ShortlistButtons';
import type { CandidateSummary, Filters } from '@/lib/client/types';

const cap = (s: string | null) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : '');

type Props = {
  c: CandidateSummary;
  rank: number;
  filters: Filters;
  selected?: boolean;
  onSelect?: (id: string) => void;
};

export function CandidateCard({ c, rank, filters, selected, onSelect }: Props) {
  const matches = matchedFilters(c, filters);

  function handleClick(e: React.MouseEvent) {
    if (!onSelect || e.metaKey || e.ctrlKey || e.shiftKey) return; // let new-tab clicks through
    if (window.matchMedia('(min-width: 1024px)').matches) {
      e.preventDefault();
      onSelect(c.id);
    }
  }

  return (
    <li
      className={`rounded-3xl border bg-white p-4 transition sm:p-5 ${
        selected ? 'border-accent/40 ring-4 ring-accent/10' : 'border-line hover:border-black/15'
      }`}
    >
      <div className="flex items-start gap-3">
        <Link href={`/people/${c.id}`} onClick={handleClick} className="flex min-w-0 flex-1 gap-4">
          <div className="relative shrink-0">
            <Avatar src={c.avatar_url} name={c.full_name} size={52} />
            <span className="absolute -left-1.5 -top-1.5 rounded-full bg-white px-1.5 text-[10px] font-medium text-muted ring-1 ring-line">
              #{rank}
            </span>
          </div>
          <div className="min-w-0">
            <p className="truncate font-semibold">{c.full_name}</p>
            <p className="truncate text-sm text-ink/80">
              {c.current_title}
              {c.current_company ? ` @ ${c.current_company}` : ''}
            </p>
            <p className="truncate text-sm text-muted">
              {[[c.city, c.state].filter(Boolean).join(', '), c.years_experience !== null ? `${c.years_experience} yrs exp.` : '']
                .filter(Boolean)
                .join(' · ')}
            </p>
          </div>
        </Link>
        <ShortlistButton personId={c.id} personName={c.full_name} />
      </div>

      <ul className="mt-3 flex flex-wrap gap-1.5" aria-label={matches.length ? 'Matched filters' : 'Skills'}>
        {(matches.length ? matches : c.skills.slice(0, 4)).map((m) => (
          <li
            key={m}
            className={`rounded-lg px-2 py-0.5 text-xs ${matches.length ? 'bg-success/10 text-success' : 'bg-surface text-muted'}`}
          >
            {m}
          </li>
        ))}
      </ul>
    </li>
  );
}

// Every result matches every filter; these chips show which ones, using the person's own values.
function matchedFilters(c: CandidateSummary, f: Filters) {
  const out: string[] = [];
  if ((f.roles.length || f.engineers_only) && c.role) out.push(c.role);
  if (f.seniorities.length && c.seniority) out.push(cap(c.seniority));
  if (f.cities.length && c.city) out.push(c.city);
  if ((f.min_years !== null || f.max_years !== null) && c.years_experience !== null) out.push(`${c.years_experience} yrs exp.`);
  out.push(...f.skills);
  if (f.open_to_work) out.push('Open to work');
  // For "any of" lists we only label when there's a single value, so the chip is always true.
  if (f.company_types.length === 1) out.push(f.company_types[0] === 'startup' ? 'Startup experience' : 'Enterprise experience');
  if (f.degrees.length === 1) out.push(f.degrees[0]);
  if (f.schools.length === 1) out.push(f.schools[0]);
  return out;
}