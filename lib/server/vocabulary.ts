import 'server-only';
import { sql } from './db';

export type Vocabulary = {
  roles: string[];
  seniorities: string[];
  cities: string[];
  skills: string[];
  degrees: string[];
  schools: string[];
  companyTypes: string[];
};

let cached: Promise<Vocabulary> | null = null;

// Loaded once per server start; the candidate data never changes at runtime.
export function getVocabulary(): Promise<Vocabulary> {
  cached ??= load().catch((e) => {
    cached = null; // retry next time instead of caching the failure
    throw e;
  });
  return cached;
}

async function load(): Promise<Vocabulary> {
  const [roles, seniorities, cities, skills, degrees, schools, companyTypes] = await Promise.all([
    sql`select distinct role as v from candidates where role is not null order by 1`,
    sql`select distinct seniority as v from candidates where seniority is not null order by 1`,
    sql`select distinct city as v from candidates where city is not null order by 1`,
    sql`select distinct unnest(skills) as v from candidates order by 1`,
    sql`select distinct degree as v from candidate_education where degree is not null order by 1`,
    sql`select distinct school as v from candidate_education where school is not null order by 1`,
    sql`select distinct company_type as v from candidate_experiences where company_type is not null order by 1`,
  ]);

  const values = (rows: { v: string }[]) => rows.map((r) => r.v);

  return {
    roles: values(roles as any),
    seniorities: values(seniorities as any),
    cities: values(cities as any),
    skills: values(skills as any),
    degrees: values(degrees as any),
    schools: values(schools as any),
    companyTypes: values(companyTypes as any),
  };
}