/*
 * Extra search-accuracy tests, scored the way the graders describe:
 *   - whole result: recall (right people found) and precision (returned people who are right)
 *   - first page: share of the first 20 results that are right
 *   - briefs the data can't answer must return nobody
 *
 * The "correct" answer for each brief is computed straight from data/candidates.json by a
 * plain JavaScript rule below. It never touches the LLM or the SQL, so it independently
 * checks both halves of search.
 *
 * Run with the app running (make dev), signed in as Globex (paid, so no search limit):
 *   node scripts/replay-stripe.mjs     # makes Globex paid
 *   node scripts/eval-extra.mjs
 */

import { readFileSync } from 'node:fs';
import { createClient } from '@supabase/supabase-js';

process.loadEnvFile('.env.local');
const APP = process.env.APP_URL ?? 'http://localhost:3000';
const C = JSON.parse(readFileSync('data/candidates.json', 'utf8'));

// ---------- Rule helpers (the intended meaning of each phrase) ----------
const lc = (s) => (s ?? '').toLowerCase();
const skills = (c, ...wanted) => wanted.every((w) => c.skills.some((k) => lc(k) === lc(w)));
const role = (c, ...names) => names.includes(c.role);
const engineer = (c) => /Engineer$/.test(c.role ?? '');
const city = (c, ...names) => names.includes(c.location?.city);
const level = (c, ...levels) => levels.includes(c.seniority);
const workedAt = (c, type) => c.experiences.some((e) => e.company_type === type);
const degree = (c, ...ds) => c.education.some((e) => ds.includes(e.degree));
const school = (c, name) => c.education.some((e) => e.school === name);
const years = (c, min = -Infinity, max = Infinity) => c.years_experience >= min && c.years_experience <= max;
const nobody = () => false;

// A real school from the data (so the test works whatever the 13 schools are)
const SCHOOLS = [...new Set(C.flatMap((c) => c.education.map((e) => e.school)))].sort();
const SCHOOL = SCHOOLS.find((s) => !/stanford/i.test(s)) ?? SCHOOLS[0];

// kind: 'clear' = only one sensible reading; 'judgment' = our interpretation of an ambiguous phrase
const CASES = [
  // Synonyms and shorthand
  { kind: 'clear', brief: 'ML engineers in the Bay Area', match: (c) => role(c, 'Machine Learning Engineer') && city(c, 'San Francisco') },
  { kind: 'clear', brief: 'PMs in Seattle with an MBA', match: (c) => role(c, 'Product Manager') && city(c, 'Seattle') && degree(c, 'MBA') },
  { kind: 'clear', brief: 'frontend devs in NYC who know TypeScript', match: (c) => role(c, 'Frontend Engineer') && city(c, 'New York') && skills(c, 'TypeScript') },
  { kind: 'judgment', brief: 'Python engineers', match: (c) => engineer(c) && skills(c, 'Python') },
  { kind: 'judgment', brief: 'senior engineers in Boston', match: (c) => engineer(c) && level(c, 'senior') && city(c, 'Boston') },

  // Several values for one filter (OR) and several skills (AND)
  { kind: 'clear', brief: 'recruiters in Chicago or Atlanta', match: (c) => role(c, 'Recruiter') && city(c, 'Chicago', 'Atlanta') },
  { kind: 'clear', brief: 'junior or mid-level product designers in Los Angeles', match: (c) => role(c, 'Product Designer') && level(c, 'junior', 'mid') && city(c, 'Los Angeles') },
  { kind: 'clear', brief: 'data scientists in San Francisco with a PhD or a master’s', match: (c) => role(c, 'Data Scientist') && city(c, 'San Francisco') && degree(c, 'PhD', 'MS') },
  { kind: 'clear', brief: 'DevOps engineers in Denver who know Kubernetes and Terraform', match: (c) => role(c, 'DevOps Engineer') && city(c, 'Denver') && skills(c, 'Kubernetes', 'Terraform') },
  { kind: 'clear', brief: 'staff backend engineers who know Go', match: (c) => role(c, 'Backend Engineer') && level(c, 'staff') && skills(c, 'Go') },

  // Experience and company type
  { kind: 'clear', brief: 'data engineers with 10+ years of experience', match: (c) => role(c, 'Data Engineer') && years(c, 10) },
  { kind: 'clear', brief: 'frontend engineers in Austin with less than 3 years of experience', match: (c) => role(c, 'Frontend Engineer') && city(c, 'Austin') && years(c, -Infinity, 2) },
  { kind: 'clear', brief: 'full stack engineers who have worked at an enterprise and are open to work', match: (c) => role(c, 'Full Stack Engineer') && workedAt(c, 'enterprise') && c.open_to_work },
  { kind: 'clear', brief: 'account executives in New York with enterprise sales experience', match: (c) => role(c, 'Account Executive') && city(c, 'New York') && skills(c, 'Enterprise Sales') },
  { kind: 'clear', brief: `marketing managers who studied at ${SCHOOL}`, match: (c) => role(c, 'Marketing Manager') && school(c, SCHOOL) },

  // The data can't answer these → nobody
  { kind: 'clear', brief: 'React engineers in London', match: nobody },
  { kind: 'clear', brief: 'product designers who speak Spanish', match: nobody },
  { kind: 'clear', brief: 'backend engineers with a security clearance', match: nobody },
  { kind: 'clear', brief: 'data scientists who studied at Oxford', match: nobody },
  { kind: 'judgment', brief: 'remote mobile engineers', match: nobody },

  // Too vague to filter on → nobody
  { kind: 'judgment', brief: 'great people', match: nobody },
  { kind: 'judgment', brief: 'find me a rockstar', match: nobody },
];

// ---------- Sign in as Globex ----------
const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
  auth: { persistSession: false },
});
const { data: auth, error: authError } = await sb.auth.signInWithPassword({
  email: 'recruiter@globex.test',
  password: 'rotto-assessment',
});
if (authError) throw authError;
const headers = { Authorization: `Bearer ${auth.session.access_token}`, 'Content-Type': 'application/json' };

// ---------- Run ----------
const pct = (n) => `${Math.round(n * 100)}%`.padStart(4);
const rows = [];

for (const t of CASES) {
  const expected = new Set(C.filter(t.match).map((c) => c.id));

  const t0 = Date.now();
  const res = await fetch(`${APP}/api/search`, { method: 'POST', headers, body: JSON.stringify({ brief: t.brief }) });
  const ms = Date.now() - t0;
  if (res.status !== 200) {
    console.log(`ERROR ${res.status}  ${t.brief}  (is Globex paid? run: node scripts/replay-stripe.mjs)`);
    continue;
  }
  const first = await res.json();

  const ids = first.results.map((r) => r.id);
  for (let page = 2; ids.length < first.total; page++) {
    const r = await (await fetch(`${APP}/api/search/${first.search_id}?page=${page}`, { headers })).json();
    if (!r.results?.length) break;
    ids.push(...r.results.map((x) => x.id));
  }

  const hits = ids.filter((id) => expected.has(id)).length;
  const firstPage = first.results.map((r) => r.id);
  const firstHits = firstPage.filter((id) => expected.has(id)).length;

  const recall = expected.size ? hits / expected.size : ids.length === 0 ? 1 : 0;
  const precision = ids.length ? hits / ids.length : expected.size === 0 ? 1 : 0;
  const firstPagePrecision = firstPage.length ? firstHits / firstPage.length : expected.size === 0 ? 1 : 0;
  const exact = recall === 1 && precision === 1;

  rows.push({ ...t, recall, precision, firstPagePrecision, exact, ms });
  console.log(
    `${exact ? 'PASS' : 'FAIL'}  [${t.kind.padEnd(8)}] ${t.brief}\n` +
      `      got ${ids.length} / expected ${expected.size}   recall ${pct(recall)}   precision ${pct(precision)}   first page ${pct(firstPagePrecision)}   ${ms} ms`
  );
  if (!exact) console.log(`      filters: ${JSON.stringify(first.filters)}`);
}

// ---------- Summary ----------
const avg = (key, list = rows) => list.reduce((s, r) => s + r[key], 0) / (list.length || 1);
const clear = rows.filter((r) => r.kind === 'clear');
const times = rows.map((r) => r.ms).sort((a, b) => a - b);

console.log('\n──────── Summary ────────');
console.log(`Exact:              ${rows.filter((r) => r.exact).length}/${rows.length}   (clear-cut briefs: ${clear.filter((r) => r.exact).length}/${clear.length})`);
console.log(`Recall (found):     ${pct(avg('recall'))}`);
console.log(`Precision (right):  ${pct(avg('precision'))}`);
console.log(`First page:         ${pct(avg('firstPagePrecision'))}`);
console.log(`Search time:        median ${times[Math.floor(times.length / 2)]} ms, max ${times.at(-1)} ms (limit 3000 ms)`);
console.log(`\nSchool used in the school test: ${SCHOOL}`);
console.log('“judgment” cases encode our reading of an ambiguous phrase; a failure there is a decision to review, not necessarily a bug.');
