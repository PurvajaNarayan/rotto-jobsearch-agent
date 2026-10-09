'use client';

import { useEffect, useState } from 'react';

type Icon = { bg: string; node: React.ReactNode };

const SIZE = 'h-[0.56em] w-[0.56em]';

export function Sparkle({ className = SIZE }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className}>
      <defs>
        <linearGradient id="sparkle-fill" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#7c5cff" />
          <stop offset="0.5" stopColor="#0071e3" />
          <stop offset="1" stopColor="#2bc4b4" />
        </linearGradient>
      </defs>
      <path
        d="M12 2C12.6 7.6 16.4 11.4 22 12C16.4 12.6 12.6 16.4 12 22C11.4 16.4 7.6 12.6 2 12C7.6 11.4 11.4 7.6 12 2Z"
        fill="url(#sparkle-fill)"
      />
    </svg>
  );
}

// White line icons for the coloured tiles
function Line({ children }: { children: React.ReactNode }) {
  return (
    <svg viewBox="0 0 24 24" className={SIZE} fill="none" stroke="white" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
      {children}
    </svg>
  );
}

const People = () => (
  <svg viewBox="0 0 24 24" className={SIZE} fill="white">
    <circle cx="9" cy="8" r="3.4" />
    <circle cx="16.5" cy="9" r="2.6" opacity=".75" />
    <path d="M2.5 20c.6-3.9 3.2-6 6.5-6s5.9 2.1 6.5 6z" />
    <path d="M15.6 13.3c3 .1 5.2 2 5.7 5.2h-4.6c-.2-2-.6-3.6-1.1-5.2z" opacity=".75" />
  </svg>
);
const Search = () => <Line><circle cx="10.5" cy="10.5" r="6" /><path d="M15 15l5 5" /></Line>;
const Chat = () => <Line><path d="M4 5h16v11H9l-5 4z" /></Line>;
const Bolt = () => (
  <svg viewBox="0 0 24 24" className={SIZE} fill="white"><path d="M13.5 2L5 13.5h6L10 22l9-12h-6z" /></svg>
);
const Cap = () => <Line><path d="M2.5 9.5L12 5l9.5 4.5L12 14z" /><path d="M6.5 11.5V16c3 2.4 8 2.4 11 0v-4.5" /></Line>;
const Briefcase = () => <Line><rect x="3.5" y="7.5" width="17" height="12" rx="2.5" /><path d="M9 7.5V5.5h6v2" /></Line>;
const Code = () => <Line><path d="M8.5 7L3.5 12l5 5M15.5 7l5 5-5 5" /></Line>;
const Pin = () => <Line><path d="M12 21s6.5-5.6 6.5-11a6.5 6.5 0 10-13 0c0 5.4 6.5 11 6.5 11z" /><circle cx="12" cy="10" r="2.2" /></Line>;
const Check = () => <Line><path d="M5 12.5l4.5 4.5L19 7.5" /></Line>;

const SETS: Icon[][] = [
  [
    { bg: 'bg-white', node: <Sparkle /> },
    { bg: 'bg-[#7c5cff]', node: <Chat /> },
    { bg: 'bg-[#f2a93b]', node: <Bolt /> },
  ],
  [
    { bg: 'bg-accent', node: <People /> },
    { bg: 'bg-[#248a3d]', node: <Cap /> },
    { bg: 'bg-[#e07a5f]', node: <Briefcase /> },
    { bg: 'bg-[#6d28d9]', node: <Code /> },
  ],
  [
    { bg: 'bg-ink', node: <Search /> },
    { bg: 'bg-[#be123c]', node: <Pin /> },
    { bg: 'bg-[#0f766e]', node: <Check /> },
  ],
];

// A tile that swaps to its next icon every 3 s; `delay` staggers the tiles.
function RotatingTile({ icons, delay }: { icons: Icon[]; delay: number }) {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const next = () => setIndex((n) => (n + 1) % icons.length);
    let interval: ReturnType<typeof setInterval> | undefined;
    const start = setTimeout(() => {
      next();
      interval = setInterval(next, 3000);
    }, delay);
    return () => {
      clearTimeout(start);
      if (interval) clearInterval(interval);
    };
  }, [icons.length, delay]);

  const icon = icons[index];
  return (
    <span
      aria-hidden
      className={`mx-[0.12em] inline-grid h-[0.92em] w-[0.92em] place-items-center overflow-hidden rounded-[0.24em] align-[-0.1em] shadow-sm ring-1 ring-black/5 transition-colors duration-500 ${icon.bg}`}
    >
      <span key={index} className="grid place-items-center motion-safe:animate-[tile-in_.5s_cubic-bezier(.34,1.56,.64,1)]">
        {icon.node}
      </span>
    </span>
  );
}

export function HeroHeading() {
  return (
    <h1 className="text-center text-[2.6rem] font-semibold leading-[1.04] tracking-[-0.045em] text-ink sm:text-6xl lg:text-7xl">
      Describe <RotatingTile icons={SETS[0]} delay={3000} /> who
      <br />
      you need. We’ll
      <br />
      find <RotatingTile icons={SETS[1]} delay={4000} /> them <RotatingTile icons={SETS[2]} delay={5000} /> fast
    </h1>
  );
}