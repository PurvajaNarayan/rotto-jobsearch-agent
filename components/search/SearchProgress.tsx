'use client';

import { useEffect, useState } from 'react';

const STEPS = ['Reading your brief', 'Turning it into filters', 'Finding matching people'];

// Mirrors the real pipeline: LLM (~2 s) → filters → SQL.
export function SearchProgress() {
  const [step, setStep] = useState(0);

  useEffect(() => {
    const a = setTimeout(() => setStep(1), 700);
    const b = setTimeout(() => setStep(2), 1600);
    return () => {
      clearTimeout(a);
      clearTimeout(b);
    };
  }, []);

  return (
    <div className="mt-4 rounded-3xl bg-surface/70 p-5" role="status" aria-live="polite">
      <ul className="space-y-3">
        {STEPS.map((s, i) => (
          <li key={s} className={`flex items-center gap-3 text-sm ${i <= step ? 'text-ink' : 'text-muted/50'}`}>
            {i < step ? (
              <span className="grid h-5 w-5 place-items-center rounded-full bg-success text-[11px] text-white">✓</span>
            ) : i === step ? (
              <span className="h-5 w-5 animate-spin rounded-full border-2 border-line border-t-accent" />
            ) : (
              <span className="h-5 w-5 rounded-full border-2 border-line" />
            )}
            {s}
          </li>
        ))}
      </ul>
    </div>
  );
}