import 'server-only';
import { sql } from './db';
import { HttpError } from './http';

export const FREE_SEARCHES = 1;

export const isPaid = (status: string | null) => status === 'active';

export function remaining(row: { searches_used: number; subscription_status: string | null }) {
  return isPaid(row.subscription_status) ? null : Math.max(0, FREE_SEARCHES - row.searches_used);
}

// One atomic UPDATE: Postgres locks the company row, so when many requests
// arrive at once, only the first can pass the "searches_used < 1" check.
export async function consumeSearch(companyId: string) {
  const rows = await sql<{ searches_used: number; subscription_status: string | null }[]>`
    update companies
    set searches_used = searches_used + 1
    where id = ${companyId}
      and (subscription_status = 'active' or searches_used < ${FREE_SEARCHES})
    returning searches_used, subscription_status`;

  if (!rows.length) {
    throw new HttpError(402, 'Your free search has been used. Upgrade to keep searching.');
  }
  return { searches_remaining: remaining(rows[0]) };
}

// Give the search back if we couldn't complete it (e.g. the LLM failed).
export async function refundSearch(companyId: string) {
  await sql`
    update companies set searches_used = greatest(searches_used - 1, 0)
    where id = ${companyId}`;
}