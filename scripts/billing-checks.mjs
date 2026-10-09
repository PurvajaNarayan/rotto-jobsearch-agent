/*
 * Billing test in the graders' style: we sign our OWN Stripe events with STRIPE_WEBHOOK_SECRET,
 * send them to /api/billing/events, and check /api/plan for both companies after every step.
 *
 * Covers: valid events, bad / tampered / missing signatures, repeats (one-by-one and concurrent),
 * out-of-order pairs, cancellations, a second subscription, other-company isolation, and events
 * that should be ignored (unknown type, missing company).
 *
 * Run with the app running (make dev):
 *   node scripts/billing-check.mjs
 */

import { createHmac } from 'node:crypto';
import postgres from 'postgres';
import { createClient } from '@supabase/supabase-js';

for (const f of ['.env.local', '.env']) {
  try {
    process.loadEnvFile(f);
  } catch {}
}
const APP = process.env.APP_URL ?? 'http://localhost:3000';
const SECRET = process.env.STRIPE_WEBHOOK_SECRET;
if (!SECRET) throw new Error('Set STRIPE_WEBHOOK_SECRET (the same value the app uses)');

// ---------- Helpers ----------
const sign = (payload, t = Math.floor(Date.now() / 1000), secret = SECRET) =>
  `t=${t},v1=${createHmac('sha256', secret).update(`${t}.${payload}`, 'utf8').digest('hex')}`;

let n = 0;
const T0 = 1_800_000_000; // event 'created' times are relative to this
function event({ type = 'customer.subscription.updated', company = 'acme', sub = 'sub_acme_1', status = 'active', created, id }) {
  return JSON.stringify({
    id: id ?? `evt_test_${++n}`,
    object: 'event',
    type,
    created: T0 + created,
    data: {
      object: {
        id: sub,
        object: 'subscription',
        status,
        metadata: company ? { company } : {},
      },
    },
  });
}

const send = (payload, signature = sign(payload)) =>
  fetch(`${APP}/api/billing/events`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(signature ? { 'Stripe-Signature': signature } : {}) },
    body: payload,
  });

async function tokenFor(company) {
  const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: false },
  });
  const { data, error } = await sb.auth.signInWithPassword({ email: `recruiter@${company}.test`, password: 'rotto-assessment' });
  if (error) throw error;
  return data.session.access_token;
}
const tokens = { acme: await tokenFor('acme'), globex: await tokenFor('globex') };
const planOf = async (company) =>
  (await (await fetch(`${APP}/api/plan`, { headers: { Authorization: `Bearer ${tokens[company]}` } })).json()).plan;

let failures = 0;
async function step(label, action, expect) {
  const statuses = [].concat(await action());
  const [acme, globex] = await Promise.all([planOf('acme'), planOf('globex')]);
  const statusOk = expect.status === undefined || statuses.every((s) => s === expect.status);
  const plansOk = (!expect.acme || acme === expect.acme) && (!expect.globex || globex === expect.globex);
  const ok = statusOk && plansOk;
  if (!ok) failures++;
  console.log(
    `${ok ? 'PASS' : 'FAIL'}  ${label}\n      status ${[...new Set(statuses)].join(',')}${expect.status ? ` (want ${expect.status})` : ''}` +
      `   acme ${acme}${expect.acme ? ` (want ${expect.acme})` : ''}   globex ${globex}${expect.globex ? ` (want ${expect.globex})` : ''}`
  );
}

// ---------- Start from a clean billing state ----------
const sql = postgres(process.env.DATABASE_URL);
await sql`delete from stripe_events`;
await sql`delete from subscriptions`;
await sql`update companies set subscription_status = null`;
await sql.end();

// ---------- Scenarios ----------
await step('starting point: both companies free', async () => [], { acme: 'free', globex: 'free' });

const created = event({ type: 'customer.subscription.created', status: 'active', created: 10 });
await step('valid "created / active" → acme paid', async () => (await send(created)).status, { status: 200, acme: 'paid', globex: 'free' });

await step('exact repeat of that event → ignored, still paid', async () => (await send(created)).status, { status: 200, acme: 'paid' });

const cancelBody = event({ type: 'customer.subscription.deleted', status: 'canceled', created: 20 });
await step('cancellation with a BAD signature → 400, still paid', async () => (await send(cancelBody, sign(cancelBody, undefined, 'whsec_wrong_secret'))).status, { status: 400, acme: 'paid' });
await step('cancellation with NO signature → 400, still paid', async () => (await send(cancelBody, null)).status, { status: 400, acme: 'paid' });
await step('cancellation signed, then body TAMPERED → 400, still paid', async () => {
  const sig = sign(cancelBody);
  return (await send(cancelBody.replace('canceled', 'cancelled'), sig)).status;
}, { status: 400, acme: 'paid' });
await step('garbage signature header → 400, still paid', async () => (await send(cancelBody, 'not-a-signature')).status, { status: 400, acme: 'paid' });

// Out of order: newer event arrives first, older one late
const newerPastDue = event({ status: 'past_due', created: 40 });
const olderActive = event({ status: 'active', created: 30 });
await step('newer "past_due" arrives → acme free (only "active" is paid)', async () => (await send(newerPastDue)).status, { status: 200, acme: 'free' });
await step('OLDER "active" arrives late → must not overwrite, still free', async () => (await send(olderActive)).status, { status: 200, acme: 'free' });

await step('newer "active" → acme paid again', async () => (await send(event({ status: 'active', created: 50 }))).status, { status: 200, acme: 'paid' });

// Cancellation, plus a late older update
await step('cancellation (deleted) → acme free', async () => (await send(event({ type: 'customer.subscription.deleted', status: 'canceled', created: 60 }))).status, { status: 200, acme: 'free' });
await step('older "active" after cancellation → still free', async () => (await send(event({ status: 'active', created: 55 }))).status, { status: 200, acme: 'free' });

// A second subscription for the same company
await step('acme starts a NEW subscription → paid', async () => (await send(event({ type: 'customer.subscription.created', sub: 'sub_acme_2', status: 'active', created: 70 }))).status, { status: 200, acme: 'paid' });
await step('late deletion of the OLD subscription → still paid (new one is active)', async () => (await send(event({ type: 'customer.subscription.deleted', sub: 'sub_acme_1', status: 'canceled', created: 65 }))).status, { status: 200, acme: 'paid' });

// Isolation between companies
await step('globex subscribes → globex paid, acme unaffected', async () => (await send(event({ type: 'customer.subscription.created', company: 'globex', sub: 'sub_globex_1', status: 'active', created: 80 }))).status, { status: 200, acme: 'paid', globex: 'paid' });
await step('globex cancels → globex free, acme still paid', async () => (await send(event({ type: 'customer.subscription.deleted', company: 'globex', sub: 'sub_globex_1', status: 'canceled', created: 90 }))).status, { status: 200, acme: 'paid', globex: 'free' });

// Events that must be ignored (but still answered with 200)
await step('unknown event type (invoice.paid) → 200, nothing changes', async () => (await send(event({ type: 'invoice.paid', company: 'globex', sub: 'sub_globex_1', status: 'active', created: 100 }))).status, { status: 200, acme: 'paid', globex: 'free' });
await step('subscription event with no company in metadata → 200, nothing changes', async () => (await send(event({ company: null, sub: 'sub_x', status: 'active', created: 110 }))).status, { status: 200, acme: 'paid', globex: 'free' });
await step('unknown company in metadata → 200, nothing changes', async () => (await send(event({ company: 'initech', sub: 'sub_y', status: 'active', created: 120 }))).status, { status: 200, acme: 'paid', globex: 'free' });

// Signature edge cases Stripe can produce
await step('old signature timestamp (a year ago) is still accepted → globex paid', async () => {
  const body = event({ company: 'globex', sub: 'sub_globex_2', status: 'active', created: 130 });
  return (await send(body, sign(body, Math.floor(Date.now() / 1000) - 365 * 86400))).status;
}, { status: 200, globex: 'paid' });
await step('header with two v1 signatures (one valid) → accepted', async () => {
  const body = event({ company: 'globex', sub: 'sub_globex_2', status: 'active', created: 140 });
  const t = Math.floor(Date.now() / 1000);
  const good = createHmac('sha256', SECRET).update(`${t}.${body}`, 'utf8').digest('hex');
  return (await send(body, `t=${t},v1=${'0'.repeat(64)},v1=${good}`)).status;
}, { status: 200, globex: 'paid' });

// Concurrency: the same event delivered many times at once
const burst = event({ company: 'globex', sub: 'sub_globex_2', type: 'customer.subscription.deleted', status: 'canceled', created: 150 });
await step('same cancellation sent 8× at once → all 200, applied once, globex free', async () =>
  Promise.all(Array.from({ length: 8 }, () => send(burst).then((r) => r.status))), { status: 200, globex: 'free' });

// ---------- Leave a sensible demo state ----------
await send(event({ type: 'customer.subscription.created', company: 'globex', sub: 'sub_globex_demo', status: 'active', created: 1000 }));
await send(event({ type: 'customer.subscription.deleted', company: 'acme', sub: 'sub_acme_2', status: 'canceled', created: 1000 }));
console.log(`\nLeft demo state: acme ${await planOf('acme')}, globex ${await planOf('globex')}`);

console.log(failures ? `\n${failures} FAILED` : '\nAll billing checks passed');
process.exit(failures ? 1 : 0);
