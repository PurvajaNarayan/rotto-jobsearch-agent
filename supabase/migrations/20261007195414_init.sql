-- ===== Companies & recruiters =====
create table companies (
  id text primary key,                  -- 'acme' | 'globex'
  name text not null,
  searches_used int not null default 0,
  subscription_status text,             -- set only by the Stripe webhook
  billing_event_at bigint               -- 'created' time of newest event applied
);

create table recruiters (
  user_id uuid primary key references auth.users on delete cascade,
  company_id text not null references companies
);

-- ===== Candidates (shared by everyone) =====
create table candidates (
  id text primary key,                  -- 'cand_0001'
  full_name text not null,
  avatar_url text,
  headline text,
  current_title text,
  current_company text,
  current_company_logo_url text,
  role text,
  seniority text,
  years_experience int,
  city text,
  state text,
  country text,
  open_to_work boolean,
  skills text[] not null default '{}',     -- as shown in the UI
  skills_lc text[] not null default '{}'   -- lowercased, for matching
);

create index candidates_role_idx      on candidates (role);
create index candidates_seniority_idx on candidates (seniority);
create index candidates_city_idx      on candidates (city);
create index candidates_years_idx     on candidates (years_experience);
create index candidates_skills_idx    on candidates using gin (skills_lc);

create table candidate_experiences (
  candidate_id text references candidates on delete cascade,
  position int not null,                -- 0 = most recent
  title text,
  company text,
  company_logo_url text,
  company_type text,
  start_year int,
  end_year int,                         -- null = current job
  description text,
  primary key (candidate_id, position)
);
create index experiences_company_type_idx on candidate_experiences (company_type);

create table candidate_education (
  candidate_id text references candidates on delete cascade,
  position int not null,
  school text,
  degree text,
  field text,
  graduation_year int,
  primary key (candidate_id, position)
);

-- ===== Company-owned data =====
create table shortlists (
  id uuid primary key default gen_random_uuid(),
  company_id text not null references companies,
  name text not null,
  created_at timestamptz not null default now()
);

create table shortlist_people (
  shortlist_id uuid references shortlists on delete cascade,
  candidate_id text references candidates,
  added_at timestamptz not null default now(),
  primary key (shortlist_id, candidate_id)
);

create table saved_briefs (
  id uuid primary key default gen_random_uuid(),
  company_id text not null references companies,
  brief text not null,
  filters jsonb not null,
  created_at timestamptz not null default now()
);

create table searches (
  id uuid primary key default gen_random_uuid(),
  company_id text not null references companies,
  brief text not null,
  filters jsonb not null,
  created_at timestamptz not null default now()
);

create table stripe_events (
  id text primary key,
  processed_at timestamptz not null default now()
);

-- ===== Row Level Security =====
create function current_company_id() returns text
language sql stable security definer set search_path = public
as $$ select company_id from recruiters where user_id = auth.uid() $$;

alter table companies             enable row level security;
alter table recruiters            enable row level security;
alter table candidates            enable row level security;
alter table candidate_experiences enable row level security;
alter table candidate_education   enable row level security;
alter table shortlists            enable row level security;
alter table shortlist_people      enable row level security;
alter table saved_briefs          enable row level security;
alter table searches              enable row level security;
alter table stripe_events         enable row level security;

create policy read_candidates  on candidates            for select to authenticated using (true);
create policy read_experiences on candidate_experiences for select to authenticated using (true);
create policy read_education   on candidate_education   for select to authenticated using (true);

create policy own_company   on companies  for select to authenticated using (id = current_company_id());
create policy own_recruiter on recruiters for select to authenticated using (user_id = auth.uid());

create policy own_shortlists on shortlists for all to authenticated
  using (company_id = current_company_id())
  with check (company_id = current_company_id());

create policy own_shortlist_people on shortlist_people for all to authenticated
  using (exists (select 1 from shortlists s
                 where s.id = shortlist_id and s.company_id = current_company_id()))
  with check (exists (select 1 from shortlists s
                 where s.id = shortlist_id and s.company_id = current_company_id()));

create policy own_saved_briefs on saved_briefs for all to authenticated
  using (company_id = current_company_id())
  with check (company_id = current_company_id());

create policy own_searches on searches for select to authenticated
  using (company_id = current_company_id());

-- stripe_events: RLS on, no policies → only the server (secret key) can touch it