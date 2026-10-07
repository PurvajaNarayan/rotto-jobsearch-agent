// Instead of copying the keys by hand, the script asks Supabase for them and writes them into .env.local for you.
import { execSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';

// Read local Supabase settings (ignore update notices and other noise)
const out = execSync('npx supabase status -o env', {
  encoding: 'utf8',
  stdio: ['ignore', 'pipe', 'ignore'],
});

const vars = Object.fromEntries(
  [...out.matchAll(/^([A-Z_]+)="(.*)"$/gm)].map((m) => [m[1], m[2]])
);

for (const key of ['API_URL', 'PUBLISHABLE_KEY', 'SECRET_KEY', 'DB_URL']) {
  if (!vars[key]) {
    console.error(`Missing ${key} from supabase status. Is Supabase running?`);
    process.exit(1);
  }
}

writeFileSync(
  '.env.local',
  [
    `NEXT_PUBLIC_SUPABASE_URL=${vars.API_URL}`,
    `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=${vars.PUBLISHABLE_KEY}`,
    `SUPABASE_SECRET_KEY=${vars.SECRET_KEY}`,
    `DATABASE_URL=${vars.DB_URL}`,
  ].join('\n') + '\n'
);

console.log('Wrote .env.local');