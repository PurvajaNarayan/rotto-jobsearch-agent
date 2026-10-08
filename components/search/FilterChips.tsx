'use client';

import type { Filters, Vocabulary } from '@/lib/client/types';

type ListField = 'roles' | 'seniorities' | 'cities' | 'skills' | 'company_types' | 'degrees' | 'schools';

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

const LIST_FIELDS: { field: ListField; vocab: keyof Vocabulary; label: (v: string) => string }[] = [
  { field: 'roles', vocab: 'roles', label: (v) => v },
  { field: 'seniorities', vocab: 'seniorities', label: cap },
  { field: 'cities', vocab: 'cities', label: (v) => `In ${v}` },
  { field: 'skills', vocab: 'skills', label: (v) => `Knows ${v}` },
  {
    field: 'company_types',
    vocab: 'companyTypes',
    label: (v) => (v === 'startup' ? 'Worked at a startup' : 'Worked at an enterprise'),
  },
  { field: 'degrees', vocab: 'degrees', label: (v) => v },
  { field: 'schools', vocab: 'schools', label: (v) => `Studied at ${v}` },
];

type Props = {
  filters: Filters;
  vocab: Vocabulary | null;
  disabled?: boolean;
  onChange: (f: Filters) => void;
};

export function FilterChips({ filters, vocab, disabled, onChange }: Props) {
  const chips: React.ReactNode[] = [];

  for (const def of LIST_FIELDS) {
    for (const value of filters[def.field]) {
      chips.push(
        <Chip
          key={`${def.field}:${value}`}
          label={def.label(value)}
          value={value}
          options={vocab?.[def.vocab]}
          optionLabel={def.label}
          disabled={disabled}
          onReplace={(next) =>
            onChange({ ...filters, [def.field]: filters[def.field].map((v) => (v === value ? next : v)) })
          }
          onRemove={() => onChange({ ...filters, [def.field]: filters[def.field].filter((v) => v !== value) })}
        />
      );
    }
  }

  if (filters.engineers_only) {
    chips.push(<Chip key="eng" label="Any engineering role" disabled={disabled} onRemove={() => onChange({ ...filters, engineers_only: false })} />);
  }
  if (filters.open_to_work) {
    chips.push(<Chip key="otw" label="Open to work" disabled={disabled} onRemove={() => onChange({ ...filters, open_to_work: null })} />);
  }
  if (filters.min_years !== null) {
    chips.push(<Chip key="min" label={`${filters.min_years}+ years`} disabled={disabled} onRemove={() => onChange({ ...filters, min_years: null })} />);
  }
  if (filters.max_years !== null) {
    chips.push(<Chip key="max" label={`Up to ${filters.max_years} years`} disabled={disabled} onRemove={() => onChange({ ...filters, max_years: null })} />);
  }
  for (const u of filters.unsupported) {
    chips.push(
      <Chip
        key={`u:${u}`}
        tone="warning"
        label={`Can't filter on: ${u}`}
        disabled={disabled}
        onRemove={() => onChange({ ...filters, unsupported: filters.unsupported.filter((x) => x !== u) })}
      />
    );
  }

  if (!chips.length) return null;
  return (
    <div className="flex flex-wrap gap-2" aria-label="Filters the search understood">
      {chips}
    </div>
  );
}

type ChipProps = {
  label: string;
  value?: string;
  options?: string[];
  optionLabel?: (v: string) => string;
  onReplace?: (v: string) => void;
  onRemove: () => void;
  disabled?: boolean;
  tone?: 'default' | 'warning';
};

function Chip({ label, value, options, optionLabel, onReplace, onRemove, disabled, tone = 'default' }: ChipProps) {
  const editable = !!onReplace && !!options && options.length > 1;

  return (
    <span
      className={`inline-flex items-center rounded-full text-sm ${
        tone === 'warning' ? 'bg-amber-50 text-amber-900' : 'bg-surface text-ink'
      }`}
    >
      <span className="relative py-1.5 pl-3.5 pr-1">
        {label}
        {editable && <span aria-hidden className="ml-1 text-muted">▾</span>}
        {editable && (
          <select
            aria-label={`Change ${label}`}
            value={value}
            disabled={disabled}
            onChange={(e) => onReplace!(e.target.value)}
            className="absolute inset-0 cursor-pointer opacity-0"
          >
            {options!.map((o) => (
              <option key={o} value={o}>
                {optionLabel ? optionLabel(o) : o}
              </option>
            ))}
          </select>
        )}
      </span>
      <button
        type="button"
        aria-label={`Remove ${label}`}
        disabled={disabled}
        onClick={onRemove}
        className="grid h-8 w-8 place-items-center rounded-full text-base text-muted transition hover:text-ink disabled:opacity-40"
      >
        ×
      </button>
    </span>
  );
}