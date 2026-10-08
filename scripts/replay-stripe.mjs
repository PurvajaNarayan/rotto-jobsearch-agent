import postgres from 'postgres';
import { readFileSync } from 'node:fs';
import { createClient } from '@supabase/supabase-js';

process.loadEnvFile('.env.local');
const APP = 'http://localhost:3000';
const file = JSON.parse(readFileSync('data/stripe-events.json', 'utf8'));

// Start from a clean billing state so the test is repeatable.
const sql = postgres(process.env.DATABASE_URL);
await sql`delete from stripe_events`;
await sql`delete from subscriptions`;
await sql`update companies set subscription_status = null`;
await sql.end();

const sigHeader = (headers) =>
  Object.entries(headers).find(([k]) => k.toLowerCase() === 'stripe-signature')?.[1];

const send = (payload, signature) =>
  fetch(`${APP}/api/billing/events`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Stripe-Signature': signature },
    body: payload,
  });

let failures = 0;
const check = (ok, label) => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}`);
  if (!ok) failures++;
};

// Security checks first, so they don't touch billing state.
const first = file.events[0];
check((await send(first.payload, 't=1,v1=deadbeef')).status === 400, 'bad signature → 400');
check((await send(first.payload.replace('"active"', '"canceled"'), sigHeader(first.headers))).status === 400, 'tampered body → 400');
check((await fetch(`${APP}/api/billing/events`, { method: 'POST', body: first.payload })).status === 400, 'missing signature → 400');

// Replay the sample in file order.
for (const e of file.events) {
  const res = await send(e.payload, sigHeader(e.headers));
  const body = await res.json();
  check(res.status === 200, `${e.description} → ${res.status} (${body.result ?? body.error})`);
}

// Final plans must match the expected result.
for (const [company, expected] of Object.entries(file.expected_plans_after)) {
  const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: false },
  });
  const { data } = await sb.auth.signInWithPassword({ email: `recruiter@${company}.test`, password: 'rotto-assessment' });
  const plan = await (await fetch(`${APP}/api/plan`, { headers: { Authorization: `Bearer ${data.session.access_token}` } })).json();
  check(plan.plan === expected, `${company}: plan is ${plan.plan} (expected ${expected})`);
}

console.log(failures ? `\n${failures} FAILED` : '\nAll billing checks passed');
process.exit(failures ? 1 : 0);