'use client';

import { Sheet } from './Sheet';
import { Sparkle } from './HeroHeading';

const Check = () => (
  <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0 text-success" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </svg>
);

export function UpgradeDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Sheet open={open} onClose={onClose} title="Go unlimited" bare>
      <div className="pt-2 text-center">
        <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-white shadow-sm ring-1 ring-black/5">
          <Sparkle className="h-6 w-6" />
        </span>
        <h2 className="mt-4 text-2xl font-semibold tracking-tight">Go unlimited</h2>
        <p className="mt-1.5 text-sm text-muted">One plan for your whole company.</p>
      </div>

      {/* Free vs Paid at a glance */}
      <div className="mt-6 grid grid-cols-2 gap-3">
        <div className="rounded-2xl bg-surface p-4">
          <p className="text-xs font-medium uppercase tracking-wide text-muted">Free</p>
          <p className="mt-1 text-3xl font-semibold tracking-tight">1</p>
          <p className="text-sm text-muted">search</p>
        </div>
        <div className="rounded-2xl bg-ink p-4 text-white">
          <p className="text-xs font-medium uppercase tracking-wide text-white/60">Paid</p>
          <p className="mt-1 text-3xl font-semibold tracking-tight">∞</p>
          <p className="text-sm text-white/70">searches</p>
        </div>
      </div>

      <ul className="mt-5 space-y-2.5 text-sm">
        <li className="flex items-center gap-2.5"><Check />Unlimited searches and filter edits</li>
        <li className="flex items-center gap-2.5"><Check />Shared shortlists and saved searches</li>
        <li className="flex items-center gap-2.5"><Check />Paging through results is always free</li>
      </ul>

      <p className="mt-5 rounded-2xl bg-accent/5 px-4 py-3 text-sm text-ink/80">
        Subscribe through Stripe and your plan switches to Paid automatically.
      </p>

      <button
        onClick={onClose}
        className="mt-6 w-full rounded-full bg-ink py-3.5 font-medium text-white shadow-lg shadow-black/10 transition hover:bg-black active:scale-[0.99]"
      >
        Got it
      </button>
    </Sheet>
  );
}