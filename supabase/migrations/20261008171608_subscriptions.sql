create table subscriptions (
  id text primary key,                 -- Stripe subscription id (sub_...)
  company_id text not null references companies,
  status text not null,
  event_created bigint not null        -- 'created' time of the newest event applied
);

-- RLS on with no policies: only the server can read or write it.
alter table subscriptions enable row level security;

-- Replaced by per-subscription tracking above.
alter table companies drop column billing_event_at;