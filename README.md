# Talent Search: plain-English candidate search

```bash
export ANTHROPIC_API_KEY=…  STRIPE_WEBHOOK_SECRET=…
make setup   # install, start Supabase, migrate, seed 5,000 candidates + both recruiters
make dev     # http://localhost:3000   (make test runs every check below)
```

Both companies start on the **free plan** (1 search). To make Globex paid by sending the sample Stripe events, run this in a second terminal while the app is running:

```bash
node scripts/replay-stripe.mjs   # acme → free, globex → paid
node scripts/reset-usage.mjs     # optional: give both companies their free search back
```

Sign in as `recruiter@acme.test` or `recruiter@globex.test`, password `rotto-assessment`.

Layout: `supabase/migrations` (data + RLS) · `lib/server` + `app/api` (logic + thin routes) · `app/` + `components/` (UI) · `scripts/` (seed and tests).

## Project structure

```
supabase/migrations/      DATA      tables, indexes, row-level security, subscriptions
scripts/seed.ts           DATA      loads data/candidates.json, the two companies and recruiters

lib/server/               BACKEND   business logic; `server-only`, never shipped to the browser
  auth.ts                           verify the recruiter's token → their company
  llm.ts · filters.ts · vocabulary.ts   brief → validated filters (enums + Zod)
  search.ts                         filters → parameterized SQL, ranking, paging
  plan.ts                           free-plan limit (one atomic UPDATE)
  billing.ts                        Stripe signature, dedupe, out-of-order handling
  db.ts · supabase.ts · http.ts     Postgres client, Supabase clients, errors

app/api/                  API       thin routes: authenticate → validate → call lib/server
  search · search/[id] · people/[id] · shortlists/… · saved-briefs/… · plan · billing/events · vocabulary

app/(app)/ · app/login/   UI        pages: search (/), candidate, shortlists, login
components/               UI        Composer, FilterChips, CandidateCard, SearchMap, ShortlistButtons, …
lib/client/               UI        fetch helper that attaches the token, shared types

scripts/*.mjs             TESTS     accuracy, billing, free limit, security, hostile briefs, secrets, speed
data/                     FIXTURES  candidates, sample Stripe events, example queries
```

The browser only talks to `app/api`; routes stay thin and all logic lives in `lib/server`, which UI code can't import (`server-only` fails the build).

## Trade-offs
- **Structured filters + SQL, not embeddings.** the data uses exact answer sets, so set membership matters more than semantic closeness. SQL is deterministic, explainable (every result matches every chip), and fast (under 40 ms).
- **One forced tool call with enums, then deterministic `normalize()`.** Constrains output at generation time and keeps latency near 2 s; invariants (no empty filters, dedupe, role overrides "any engineer") live in code, not the prompt. Cost: the vocabulary is sent on every call, and a single call can't self-correct.
- **Two data paths.** A direct Postgres client for shared candidate data (`@>`, `exists`, custom ordering); the user-scoped Supabase client for company data, so RLS enforces isolation even if route code were wrong. Cost: the direct client bypasses RLS, so it only ever uses `companyId` from the verified token.
- **Offset paging over stored filters.** Static data plus a total order ending in `id` gives every result exactly once at 40–110 ms. Cost: would drift with live data, where I'd switch to keyset paging or a snapshot.
- **Atomic `UPDATE … WHERE searches_used < 1` for the free limit.** Row locking makes check-and-increment one step, with no extra infrastructure. Cost: the search is consumed before the LLM runs, so failures need a refund.
- **Billing state per subscription, keyed by event `created`.** Handles out-of-order delivery and a new subscription outliving an old one's late cancellation; dedupe and apply run in one transaction. Cost: an extra table, one-second timestamp resolution, and `stripe_events` grows unbounded.
- **HMAC verified without a timestamp window.** The sample events are pre-signed; dedupe plus ordering make replays harmless. Cost: no time-based replay defense.
- **`auth.getUser()` on every request.** Authoritative (catches deleted users), at the cost of a network hop per call.
- **Client-side fetching, Cache Components off.** Every screen is personal and fetched after sign-in; routes are warmed on `make dev` to avoid first-request compiles.

**Where the spec is silent, I chose:** "senior" = senior only; a technology without a role = any engineering role; editing a filter or re-running a saved search counts as a search (only paging is free); a failed LLM call refunds the search; only `active` is paid; unknown events get 200 and are ignored.

## How search works
1. **The LLM turns the brief into filters, nothing else.** Claude is forced to call one `set_filters` tool whose schema lists the *real* values loaded from the database (13 roles, 4 seniorities, 10 cities, 79 skills, 5 degrees, 13 schools, 2 company types), plus years, open-to-work and an `unsupported` list. It never sees a candidate.
2. **Postgres finds and ranks the people.** Filters become one parameterized query: fields are ANDed, values within a field ORed, skills all required (`skills_lc @> …` on a GIN index), experience and education via `exists`. Order: open to work, then years, then `id`, so paging is deterministic and every result appears exactly once. Pages re-run the stored filters (40–110 ms) and never call the LLM or use a search.
3. **Edited chips skip the LLM:** the UI posts the corrected filters, validated against the same schema.

The rules ("senior" = senior only, "worked at a startup" = any job, "X experience" = skill X if one exists, "React engineers" = any engineering role with React) were reverse-engineered from `queries.json`, which turned out to be exact sets.

## Stopping the LLM inventing filters
Three layers: **enums** in the tool schema (only values that exist), **Zod** validation of the reply (anything else is rejected), and **`unsupported`**: a requirement no field can express (a language, "remote", London, Oxford, a vague "great people") returns **zero results** with the reason shown, never an approximation. The brief is wrapped and declared untrusted, so an injection can at worst produce wrong filters, never SQL, never another company's data.

## Model and cost
**Claude Haiku 4.5** (`claude-haiku-4-5-20251001`): reliable forced tool calls with enums at low latency, which is what this step needs; the task is tightly constrained, so a larger model would mostly add time and cost. About 2,000 input and 150 output tokens per search ≈ **$0.003 per search**. Median search 2.2 s end to end.

## Product guarantees
- **Two companies, fully separated:** RLS on every table keyed to the recruiter's company; company data goes through the user's token, so the database enforces it even if route code were wrong. Recruiters can't change their plan, counter or company.
- **Free plan, exactly one search:** one atomic `UPDATE … WHERE searches_used < 1 RETURNING`; 20 concurrent requests → exactly one 200. Refunded if the LLM fails.
- **Billing:** signature checked (HMAC, constant time), repeats ignored via a processed-events table, and state kept **per subscription** with the event's `created` time, so an older event can't overwrite a newer one and a late cancellation of an old subscription can't downgrade a company with a new one. Paid while any subscription is `active`.
- **Secrets** stay server-side (`server-only` imports); only the Supabase URL and publishable key reach the browser.

## Verified by scripts
10/10 provided briefs and **22/22 held-out briefs** scored against an independent rule-based oracle (unanswerable and vague ones included) · 22/22 billing steps with self-signed events · 25/25 free-limit checks · cross-company and hostile-brief checks · secret scan of bundles, pages and git history · speed check.