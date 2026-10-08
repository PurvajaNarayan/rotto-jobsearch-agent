import 'server-only';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { sql } from './db';

const COMPANIES = new Set(['acme', 'globex']);
const SUBSCRIPTION_EVENTS = new Set([
  'customer.subscription.created',
  'customer.subscription.updated',
  'customer.subscription.deleted',
]);

// Stripe-Signature: t=<timestamp>,v1=<hex HMAC>[,v1=...]
// The HMAC is SHA-256 over "<timestamp>.<raw body>" using the webhook secret.
export function verifySignature(payload: string, header: string | null, secret: string) {
  if (!header) return false;

  const parts = header.split(',').map((p) => p.trim().split('='));
  const t = parts.find(([k]) => k === 't')?.[1];
  const signatures = parts.filter(([k]) => k === 'v1').map(([, v]) => v ?? '');
  if (!t || !/^\d+$/.test(t) || !signatures.length) return false;

  const expected = createHmac('sha256', secret).update(`${t}.${payload}`, 'utf8').digest();
  return signatures.some((s) => {
    const given = Buffer.from(s, 'hex');
    return given.length === expected.length && timingSafeEqual(given, expected);
  });
}

export type StripeEvent = {
  id: string;
  type: string;
  created: number;
  data?: { object?: { id?: string; status?: string; metadata?: { company?: string } } };
};

export async function applyEvent(event: StripeEvent) {
  const sub = event.data?.object;
  const company = sub?.metadata?.company;
  const relevant =
    SUBSCRIPTION_EVENTS.has(event.type) && !!sub?.id && !!company && COMPANIES.has(company);

  // One transaction: if anything fails, the event isn't marked as processed,
  // so Stripe's retry will be applied properly.
  return sql.begin(async (tx) => {
    // 1. Repeats: the first insert wins; a repeat inserts nothing.
    const fresh = await tx`
      insert into stripe_events (id) values (${event.id})
      on conflict do nothing returning id`;
    if (!fresh.length) return 'duplicate';
    if (!relevant) return 'ignored';

    const status = event.type === 'customer.subscription.deleted' ? 'canceled' : (sub!.status ?? 'unknown');

    // Serialize events for the same company.
    await tx`select 1 from companies where id = ${company!} for update`;

    // 2. Out of order: only overwrite if this event is at least as new as the stored one.
    const updated = await tx`
      insert into subscriptions (id, company_id, status, event_created)
      values (${sub!.id!}, ${company!}, ${status}, ${event.created})
      on conflict (id) do update
        set status = excluded.status,
            event_created = excluded.event_created,
            company_id = excluded.company_id
        where excluded.event_created >= subscriptions.event_created
      returning id`;
    if (!updated.length) return 'stale'; // an older event arrived late; newer state kept

    // 3. Paid while any of the company's subscriptions is active.
    await tx`
      update companies set subscription_status =
        case when exists (
          select 1 from subscriptions s where s.company_id = ${company!} and s.status = 'active'
        ) then 'active' else 'inactive' end
      where id = ${company!}`;

    return 'applied';
  });
}