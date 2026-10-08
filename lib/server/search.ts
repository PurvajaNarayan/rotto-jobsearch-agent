import 'server-only';
import { sql } from './db';
import type { Filters } from './filters';

export const PAGE_SIZE = 20;

export type CandidateSummary = {
  id: string;
  full_name: string;
  avatar_url: string | null;
  headline: string | null;
  current_title: string | null;
  role: string | null;                     // ← ADDED
  current_company: string | null;
  current_company_logo_url: string | null;
  city: string | null;
  state: string | null;
  seniority: string | null;
  years_experience: number | null;
  open_to_work: boolean | null;
  skills: string[];
};

// Every value is passed as a query parameter, never pasted into the SQL text,
// so a brief can't inject SQL.
function where(f: Filters) {
  const conds = [];

  if (f.roles.length) conds.push(sql`c.role in ${sql(f.roles)}`);
  if (f.engineers_only) conds.push(sql`c.role like '%Engineer'`);
  if (f.seniorities.length) conds.push(sql`c.seniority in ${sql(f.seniorities)}`);
  if (f.cities.length) conds.push(sql`c.city in ${sql(f.cities)}`);
  if (f.skills.length) {
    const wanted = f.skills.map((s) => s.toLowerCase());
    conds.push(sql`c.skills_lc @> ${sql.array(wanted)}::text[]`); // has ALL skills
  }
  if (f.company_types.length) {
    conds.push(sql`exists (
      select 1 from candidate_experiences e
      where e.candidate_id = c.id and e.company_type in ${sql(f.company_types)})`);
  }
  if (f.degrees.length) {
    conds.push(sql`exists (
      select 1 from candidate_education ed
      where ed.candidate_id = c.id and ed.degree in ${sql(f.degrees)})`);
  }
  if (f.schools.length) {
    conds.push(sql`exists (
      select 1 from candidate_education ed
      where ed.candidate_id = c.id and ed.school in ${sql(f.schools)})`);
  }
  if (f.open_to_work !== null) conds.push(sql`c.open_to_work = ${f.open_to_work}`);
  if (f.min_years !== null) conds.push(sql`c.years_experience >= ${f.min_years}`);
  if (f.max_years !== null) conds.push(sql`c.years_experience <= ${f.max_years}`);

  return conds.reduce((acc, cond) => sql`${acc} and ${cond}`, sql`true`);
}

export async function runSearch(f: Filters, page: number) {
  // Something we can't filter on → returning nothing beats returning the wrong people.
  if (f.unsupported.length) return { total: 0, results: [] as CandidateSummary[] };

  const offset = (page - 1) * PAGE_SIZE;

  const [countRows, results] = await Promise.all([
    sql<{ total: number }[]>`
      select count(*)::int as total from candidates c where ${where(f)}`,
    sql<CandidateSummary[]>`
      select c.id, c.full_name, c.avatar_url, c.headline, c.current_title, c.role,
             c.current_company, c.current_company_logo_url, c.city, c.state,
             c.seniority, c.years_experience, c.open_to_work, c.skills
      from candidates c
      where ${where(f)}
      order by c.open_to_work desc, c.years_experience desc, c.id asc
      limit ${PAGE_SIZE} offset ${offset}`,
  ]);

  return { total: countRows[0].total, results };
}