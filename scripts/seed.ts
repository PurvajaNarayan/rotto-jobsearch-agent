import { createClient } from '@supabase/supabase-js';
import { readFileSync } from 'node:fs';

process.loadEnvFile('.env.local');

type Experience = {
  title: string; company: string; company_logo_url: string; company_type: string;
  start_year: number; end_year: number | null; description: string;
};
type Education = { school: string; degree: string; field: string; graduation_year: number };
type Candidate = {
  id: string; full_name: string; avatar_url: string; headline: string;
  current_title: string; current_company: string; current_company_logo_url: string;
  role: string; seniority: string; years_experience: number;
  location: { city: string; state: string; country: string };
  open_to_work: boolean; skills: string[];
  experiences: Experience[]; education: Education[];
};

const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, {
  auth: { persistSession: false },
});

function check(error: { message: string } | null, what: string) {
  if (error) throw new Error(`${what}: ${error.message}`);
}

async function seedCompaniesAndRecruiters() {
  const { error } = await db.from('companies').upsert([
    { id: 'acme', name: 'Acme' },
    { id: 'globex', name: 'Globex' },
  ]);
  check(error, 'companies');

  const { data: list, error: listErr } = await db.auth.admin.listUsers();
  check(listErr, 'list users');

  for (const [email, companyId] of [
    ['recruiter@acme.test', 'acme'],
    ['recruiter@globex.test', 'globex'],
  ]) {
    let userId = list.users.find((u) => u.email === email)?.id;
    if (!userId) {
      const { data, error } = await db.auth.admin.createUser({
        email, password: 'rotto-assessment', email_confirm: true,
      });
      check(error, `create ${email}`);
      userId = data.user!.id;
    }
    const { error: rErr } = await db.from('recruiters').upsert({ user_id: userId, company_id: companyId });
    check(rErr, `recruiter ${email}`);
  }
}

async function seedCandidates() {
  const all: Candidate[] = JSON.parse(readFileSync('data/candidates.json', 'utf8'));

  for (let i = 0; i < all.length; i += 500) {
    const batch = all.slice(i, i + 500);

    const { error: cErr } = await db.from('candidates').upsert(batch.map((c) => ({
      id: c.id,
      full_name: c.full_name,
      avatar_url: c.avatar_url,
      headline: c.headline,
      current_title: c.current_title,
      current_company: c.current_company,
      current_company_logo_url: c.current_company_logo_url,
      role: c.role,
      seniority: c.seniority,
      years_experience: c.years_experience,
      city: c.location?.city,
      state: c.location?.state,
      country: c.location?.country,
      open_to_work: c.open_to_work,
      skills: c.skills,
      skills_lc: c.skills.map((s) => s.toLowerCase()),
    })));
    check(cErr, `candidates batch ${i}`);

    const { error: eErr } = await db.from('candidate_experiences').upsert(
      batch.flatMap((c) => c.experiences.map((e, position) => ({ candidate_id: c.id, position, ...e })))
    );
    check(eErr, `experiences batch ${i}`);

    const { error: edErr } = await db.from('candidate_education').upsert(
      batch.flatMap((c) => c.education.map((e, position) => ({ candidate_id: c.id, position, ...e })))
    );
    check(edErr, `education batch ${i}`);
  }
  console.log(`Seeded ${all.length} candidates`);
}

async function main() {
  await seedCompaniesAndRecruiters();
  await seedCandidates();
  console.log('Seed complete');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});