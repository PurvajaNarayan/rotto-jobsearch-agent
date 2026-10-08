import { createClient } from '@supabase/supabase-js';

process.loadEnvFile('.env.local');

const email = process.argv[2] ?? 'recruiter@acme.test';
const sb = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
);

const { data, error } = await sb.auth.signInWithPassword({ email, password: 'rotto-assessment' });
if (error) {
  console.error(error.message);
  process.exit(1);
}
console.log(data.session.access_token);