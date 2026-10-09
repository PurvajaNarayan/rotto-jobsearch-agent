'use client';

/*
 * Loading animation shown while a new search runs (LLM ~2 s, then SQL).
 * A simplified US map with the 10 cities in the dataset: candidates twinkle around
 * each city, signals travel along the network toward the cities named in the brief,
 * and a status line + progress bar follow the real pipeline.
 */

import { useEffect, useMemo, useState } from 'react';
import { HudBackground } from '@/components/Hudbackground';

type Pt = [number, number];

const ACCENT = '#0071e3';

// Hand-drawn, simplified outline of the contiguous US (SVG units, viewBox 910×500).
const OUTLINE: Pt[] = [[29.5, 40.4], [55.0, 29.0], [472.0, 29.0], [557.5, 48.0], [632.5, 76.5], [649.0, 99.3], [662.5, 133.5], [653.5, 162.0], [662.5, 167.7], [715.0, 152.5], [715.0, 137.3], [757.0, 131.6], [779.5, 105.0], [827.5, 105.0], [862.0, 59.4], [896.5, 108.8], [847.0, 133.5], [841.0, 150.6], [850.0, 167.7], [821.5, 175.3], [790.0, 188.6], [776.5, 219.0], [773.5, 230.4], [760.0, 257.0], [767.5, 291.2], [722.5, 315.9], [686.5, 352.0], [679.0, 382.4], [698.5, 447.0], [694.0, 481.2], [683.5, 483.1], [667.0, 454.6], [658.0, 428.0], [640.0, 393.8], [602.5, 382.4], [580.0, 386.2], [557.5, 390.0], [562.0, 409.0], [527.5, 397.6], [493.0, 395.7], [454.0, 418.5], [442.0, 466.0], [413.5, 458.4], [386.5, 401.4], [364.0, 393.8], [353.5, 409.0], [302.5, 355.8], [277.0, 365.3], [235.0, 365.3], [179.5, 338.7], [143.5, 342.5], [122.5, 314.0], [91.0, 304.5], [71.5, 270.3], [62.5, 241.8], [34.0, 192.4], [37.0, 162.0], [40.0, 82.2]];
const OUTLINE_PATH = `M${OUTLINE.map(([x, y]) => `${x} ${y}`).join(' L')} Z`;

const CITIES: Record<string, Pt> = {
  Seattle: [65.1, 55.4],
  'San Francisco': [63.7, 242.4],
  'Los Angeles': [126.4, 313.1],
  Denver: [325.2, 204.9],
  Austin: [433.9, 384.9],
  Chicago: [585.6, 164.3],
  Atlanta: [634.1, 318.8],
  Miami: [697.2, 470.6],
  'New York': [790.0, 186.5],
  Boston: [834.1, 155.2],
};

// Words in a brief that point at each city.
const ALIASES: Record<string, string[]> = {
  Seattle: ['seattle'],
  'San Francisco': ['san francisco', 'sf', 'bay area'],
  'Los Angeles': ['los angeles', 'la'],
  Denver: ['denver'],
  Austin: ['austin'],
  Chicago: ['chicago'],
  Atlanta: ['atlanta'],
  Miami: ['miami'],
  'New York': ['new york', 'nyc', 'manhattan', 'brooklyn'],
  Boston: ['boston'],
};

// ---------- Fixed decoration, computed once (seeded, so it looks the same every time) ----------

function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

function inside([x, y]: Pt) {
  let hit = false;
  for (let i = 0, j = OUTLINE.length - 1; i < OUTLINE.length; j = i++) {
    const [xi, yi] = OUTLINE[i];
    const [xj, yj] = OUTLINE[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}

const rand = seeded(7);

// Candidates clustered around each city
const CLUSTERS = Object.entries(CITIES).flatMap(([city, [cx, cy]]) =>
  Array.from({ length: 30 }, () => {
    const angle = rand() * Math.PI * 2;
    const dist = Math.pow(rand(), 0.6) * 46;
    return { city, x: cx + Math.cos(angle) * dist, y: cy + Math.sin(angle) * dist * 0.8, delay: rand() * 3 };
  })
);

// Faint dots spread across the rest of the country
const DUST: { x: number; y: number; delay: number }[] = [];
while (DUST.length < 140) {
  const p: Pt = [30 + rand() * 860, 30 + rand() * 450];
  if (inside(p)) DUST.push({ x: p[0], y: p[1], delay: rand() * 3 });
}

// Network: each city linked to its 3 nearest neighbours
const EDGES: [string, string][] = (() => {
  const names = Object.keys(CITIES);
  const seen = new Set<string>();
  const out: [string, string][] = [];
  for (const a of names) {
    const nearest = names
      .filter((b) => b !== a)
      .sort((b, c) => dist(CITIES[a], CITIES[b]) - dist(CITIES[a], CITIES[c]))
      .slice(0, 3);
    for (const b of nearest) {
      const key = [a, b].sort().join('|');
      if (!seen.has(key)) {
        seen.add(key);
        out.push([a, b]);
      }
    }
  }
  return out;
})();

function dist([x1, y1]: Pt, [x2, y2]: Pt) {
  return Math.hypot(x1 - x2, y1 - y2);
}

function citiesIn(brief: string) {
  const t = ` ${brief.toLowerCase()} `;
  return Object.keys(CITIES).filter((city) =>
    ALIASES[city].some((a) => new RegExp(`[^a-z]${a}[^a-z]`).test(t))
  );
}

// ---------- Component ----------

export function SearchMap({ brief }: { brief: string }) {
  const named = useMemo(() => citiesIn(brief), [brief]);
  const focus = new Set(named.length ? named : Object.keys(CITIES));
  const where = named.length
    ? `in ${named.length === 1 ? named[0] : `${named.slice(0, -1).join(', ')} and ${named.at(-1)}`}`
    : 'across 10 cities';

  const stages = ['Reading your brief…', 'Turning it into filters…', `Scanning 5,000 people ${where}…`, 'Ranking your matches…'];
  const [stage, setStage] = useState(0);
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    setReduced(window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    const timers = [700, 1500, 2600].map((ms, i) => setTimeout(() => setStage(i + 1), ms));
    return () => timers.forEach(clearTimeout);
  }, []);

  // Signals travel toward the focused cities.
  const signals = EDGES.flatMap(([a, b]) => {
    if (focus.has(b) && !focus.has(a)) return [[a, b]];
    if (focus.has(a) && !focus.has(b)) return [[b, a]];
    if (focus.has(a) && focus.has(b)) return [[a, b]];
    return [];
  }) as [string, string][];

  return (
    <div
      className="relative isolate flex min-h-[calc(100dvh-3.5rem)] flex-col items-center px-2 pb-10 pt-10 sm:pt-14"
      role="status"
      aria-live="polite"
    >
      <HudBackground />

      <p className="text-sm font-medium text-muted">Searching for</p>
      <h1 className="mt-2 max-w-3xl text-center text-3xl font-semibold leading-tight tracking-[-0.03em] text-ink sm:text-4xl">
        “{brief}”
      </h1>

      <svg viewBox="0 0 910 500" className="mt-8 block h-auto max-h-[60dvh] w-full max-w-5xl" aria-hidden>
          <path d={OUTLINE_PATH} fill="#f5f7fb" stroke="#d3d9e3" strokeWidth="2" strokeLinejoin="round" />

          {EDGES.map(([a, b]) => (
            <line
              key={`${a}-${b}`}
              x1={CITIES[a][0]}
              y1={CITIES[a][1]}
              x2={CITIES[b][0]}
              y2={CITIES[b][1]}
              stroke={ACCENT}
              strokeOpacity={focus.has(a) || focus.has(b) ? 0.35 : 0.12}
              strokeWidth="1.5"
              strokeDasharray="4 8"
              className="motion-safe:animate-[map-flow_1.2s_linear_infinite]"
            />
          ))}

          {DUST.map((d, i) => (
            <circle
              key={`d${i}`}
              cx={d.x}
              cy={d.y}
              r="1.3"
              fill="#aab3c2"
              opacity="0.55"
              className="motion-safe:animate-[map-twinkle_3s_ease-in-out_infinite]"
              style={{ animationDelay: `${d.delay}s` }}
            />
          ))}

          {CLUSTERS.map((d, i) => {
            const on = focus.has(d.city);
            return (
              <circle
                key={`c${i}`}
                cx={d.x}
                cy={d.y}
                r={on ? 2.4 : 1.8}
                fill={on ? ACCENT : '#b8c0cd'}
                opacity={on ? 0.9 : 0.7}
                className="motion-safe:animate-[map-twinkle_2.4s_ease-in-out_infinite]"
                style={{ animationDelay: `${d.delay}s` }}
              />
            );
          })}

          {!reduced &&
            signals.map(([from, to], i) => (
              <circle key={`s${i}`} r="3.5" fill={ACCENT}>
                <animateMotion
                  dur="1.6s"
                  begin={`${(i % 6) * 0.27}s`}
                  repeatCount="indefinite"
                  path={`M${CITIES[from][0]} ${CITIES[from][1]} L${CITIES[to][0]} ${CITIES[to][1]}`}
                />
              </circle>
            ))}

          {Object.entries(CITIES).map(([city, [x, y]]) => {
            const on = focus.has(city);
            const color = on ? ACCENT : '#9aa4b5';
            return (
              <g key={city}>
                <circle
                  cx={x}
                  cy={y}
                  r="10"
                  fill="none"
                  stroke={color}
                  strokeWidth="2"
                  opacity={on ? 0.9 : 0.35}
                  className="motion-safe:animate-[map-ring_2s_ease-out_infinite]"
                  style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
                />
                <circle cx={x} cy={y} r={on ? 7 : 4.5} fill={color} stroke="#fff" strokeWidth="2" />
                <text
                  x={x + 12}
                  y={y - 10}
                  fill={on ? '#1d1d1f' : '#6e6e73'}
                  fontSize={on ? 17 : 13}
                  fontWeight={on ? 600 : 400}
                  stroke="#fff"
                  strokeWidth="4"
                  paintOrder="stroke"
                  className={on ? '' : 'max-sm:hidden'}
                >
                  {city}
                </text>
              </g>
            );
          })}
        </svg>

      <div className="mt-6 flex w-full max-w-md items-center gap-3">
        <p className="flex-1 text-sm text-ink/80">{stages[stage]}</p>
        <div className="h-1.5 w-28 shrink-0 overflow-hidden rounded-full bg-line sm:w-36">
          <div className="h-full w-[60%] rounded-full bg-accent motion-safe:w-0 motion-safe:animate-[map-progress_3.2s_cubic-bezier(.2,.8,.2,1)_forwards]" />
        </div>
      </div>
    </div>
  );
}