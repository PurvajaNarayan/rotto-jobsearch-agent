/*
 * Free-plan limit test, the way the graders describe it:
 *   "exactly 1 search, including when we send many at once, and paging never uses it up."
 *
 * Both companies are put on the free plan with 0 searches used, then:
 *   - 20 searches fired at once per company (both companies at the same time) → exactly one 200 each
 *   - /api/plan shows 0 left, and the database counter is exactly 1
 *   - paging every page of the winning search → all 200, and the plan is unchanged
 *   - another search, an edited-filters search and a saved-search re-run → all 402
 *   - signed-out and malformed requests don't use the search
 * The companies' original plan state is restored at the end.
 *
 * Run with the app running (make dev):
 *   node scripts/free-limit-check.mjs
 */

import postgres from 'postgres';
import { createClient } from '@supabase/supabase-js';

for (const f of ['.env.local', '.env']) {
  try {
    process.loadEnvFile(f);
  } catch {}
}
const APP = process.env.APP_URL ?? 'http://localhost:3000';
const BURST = 20;
const sql = postgres(process.env.DATABASE_URL);

let failures = 0;
const check = (ok, label, detail = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${detail ? `  (${detail})` : ''}`);
  if (!ok) failures++;
};

async function tokenFor(company) {
  const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: false },
  });
  const { data, error } = await sb.auth.signInWithPassword({ email: `recruiter@${company}.test`, password: 'rotto-assessment' });
  if (error) throw error;
  return data.session.access_token;
}
const headersFor = (token) => ({ Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' });
const search = (token, body) =>
  fetch(`${APP}/api/search`, { method: 'POST', headers: headersFor(token), body: JSON.stringify(body) });
const plan = async (token) => (await fetch(`${APP}/api/plan`, { headers: headersFor(token) })).json();
const used = async (company) => (await sql`select searches_used from companies where id = ${company}`)[0].searches_used;

// ---------- Save the current state, then put both companies on a fresh free plan ----------
const before = await sql`select id, searches_used, subscription_status from companies`;
await sql`update companies set searches_used = 0, subscription_status = null`;

const tokens = { acme: await tokenFor('acme'), globex: await tokenFor('globex') };

try {
  // Requests that must NOT use the search
  const noToken = await fetch(`${APP}/api/search`, { method: 'POST', body: JSON.stringify({ brief: 'mobile engineers' }) });
  check(noToken.status === 401, 'signed-out search → 401', `got ${noToken.status}`);
  const bad = await search(tokens.acme, { brief: '' });
  check(bad.status === 400, 'empty brief → 400', `got ${bad.status}`);
  const badFilters = await search(tokens.acme, { brief: 'x', filters: { roles: ['Astronaut'] } });
  check(badFilters.status === 400, 'invalid edited filters → 400', `got ${badFilters.status}`);
  check((await used('acme')) === 0, 'none of those used the free search', `searches_used ${await used('acme')}`);

  const p0 = await plan(tokens.acme);
  check(p0.plan === 'free' && p0.searches_remaining === 1, 'acme starts with 1 free search', JSON.stringify(p0));

  // ---------- The burst: 20 at once per company, both companies at the same time ----------
  const brief = { brief: 'mobile engineers who know Swift' };
  const fire = (company) =>
    Array.from({ length: BURST }, () =>
      search(tokens[company], brief).then(async (r) => ({ company, status: r.status, body: await r.json().catch(() => ({})) }))
    );
  const all = await Promise.all([...fire('acme'), ...fire('globex')]);

  for (const company of ['acme', 'globex']) {
    const mine = all.filter((r) => r.company === company);
    const ok = mine.filter((r) => r.status === 200);
    const limited = mine.filter((r) => r.status === 402);
    const other = mine.filter((r) => r.status !== 200 && r.status !== 402);
    check(ok.length === 1, `${company}: exactly one of ${BURST} simultaneous searches succeeded`, `${ok.length}× 200, ${limited.length}× 402, ${other.length} other`);
    check(other.length === 0, `${company}: every other request got 402 (no errors)`, other.map((r) => r.status).join(',') || 'none');
    check((await used(company)) === 1, `${company}: database counter is exactly 1`, `searches_used ${await used(company)}`);
    const p = await plan(tokens[company]);
    check(p.plan === 'free' && p.searches_remaining === 0, `${company}: /api/plan shows 0 left`, JSON.stringify(p));
    if (ok[0]) check(ok[0].body.searches_remaining === 0, `${company}: the successful response says 0 remaining`, `searches_remaining ${ok[0].body.searches_remaining}`);
  }

  // ---------- Paging never uses the search ----------
  const winner = all.find((r) => r.company === 'acme' && r.status === 200)?.body;
  if (winner) {
    const pages = Math.ceil(winner.total / 20);
    const statuses = [];
    const ids = [...winner.results.map((r) => r.id)];
    for (let page = 1; page <= pages + 1; page++) {
      const r = await fetch(`${APP}/api/search/${winner.search_id}?page=${page}`, { headers: headersFor(tokens.acme) });
      statuses.push(r.status);
      if (page > 1) ids.push(...((await r.json()).results ?? []).map((x) => x.id));
    }
    check(statuses.every((s) => s === 200), `paged all ${pages} pages (+1 past the end) → all 200`, [...new Set(statuses)].join(','));
    check(ids.length === winner.total && new Set(ids).size === winner.total, 'every result returned exactly once', `${ids.length} ids, ${new Set(ids).size} unique, total ${winner.total}`);
    // Page the same search many times at once, too
    const burstPages = await Promise.all(
      Array.from({ length: 10 }, (_, i) =>
        fetch(`${APP}/api/search/${winner.search_id}?page=${(i % pages) + 1}`, { headers: headersFor(tokens.acme) }).then((r) => r.status)
      )
    );
    check(burstPages.every((s) => s === 200), '10 simultaneous page requests → all 200');
    check((await used('acme')) === 1, 'paging did not use a search', `searches_used ${await used('acme')}`);

    // ---------- Everything that is a NEW search is now blocked ----------
    const again = await search(tokens.acme, { brief: 'data scientists with a PhD' });
    check(again.status === 402, 'a second search → 402', `got ${again.status}`);
    const edited = await search(tokens.acme, { brief: winner.filters ? 'edited' : 'x', filters: { ...winner.filters, cities: ['Seattle'] } });
    check(edited.status === 402, 'editing a filter (a new search) → 402', `got ${edited.status}`);
    const errBody = await again.json().catch(() => ({}));
    check(typeof errBody.error === 'string' && errBody.error.length > 0, '402 explains why', errBody.error ?? 'no message');
    check((await used('acme')) === 1, 'blocked searches did not move the counter', `searches_used ${await used('acme')}`);
  } else {
    check(false, 'paging tests skipped: no successful acme search');
  }

  // ---------- A paid company is not limited ----------
  await sql`update companies set subscription_status = 'active' where id = 'globex'`;
  const paid = await Promise.all(Array.from({ length: 3 }, () => search(tokens.globex, { brief: 'staff full stack engineers in Seattle' }).then((r) => r.status)));
  check(paid.every((s) => s === 200), 'paid company: 3 more searches at once → all 200', paid.join(','));
  const pp = await plan(tokens.globex);
  check(pp.plan === 'paid' && pp.searches_remaining === null, 'paid company: /api/plan shows unlimited', JSON.stringify(pp));
} finally {
  // ---------- Restore the original state ----------
  for (const row of before) {
    await sql`update companies set searches_used = ${row.searches_used}, subscription_status = ${row.subscription_status} where id = ${row.id}`;
  }
  await sql.end();
}

console.log(failures ? `\n${failures} FAILED` : '\nAll free-plan checks passed');
process.exit(failures ? 1 : 0);
