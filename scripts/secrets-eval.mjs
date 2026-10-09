/*
 * Checks that secret keys never reach the browser or the repo.
 *
 *   1. Production browser bundles (.next/static) contain no secret values or secret-looking keys
 *   2. Pages served by the running app, and every script they load, contain none either
 *   3. No NEXT_PUBLIC_ variable (which Next.js sends to the browser) holds a secret
 *   4. No secret value is in any committed file, or anywhere in git history
 *
 * Usage:
 *   npx next build            # creates .next/static for check 1
 *   make dev                  # (in another terminal) for check 2
 *   node scripts/secret-scan.mjs
 */

import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { execSync } from 'node:child_process';

for (const f of ['.env.local', '.env']) {
  try {
    process.loadEnvFile(f);
  } catch {}
}
const APP = process.env.APP_URL ?? 'http://localhost:3000';

// The task's published sample secret is public by design, so it's not a leak if it appears in data files.
const PUBLIC_SAMPLE = 'whsec_rotto_assessment_sample';

const SECRET_VALUES = Object.entries({
  SUPABASE_SECRET_KEY: process.env.SUPABASE_SECRET_KEY,
  ANTHROPIC_API_KEY: process.env.ANTHROPIC_API_KEY,
  STRIPE_WEBHOOK_SECRET: process.env.STRIPE_WEBHOOK_SECRET,
}).filter(([, v]) => v && v.length > 8);

// Secret-looking keys in general (catches a key even if it isn't the one in your env)
const PATTERNS = [
  ['Supabase secret key', /sb_secret_[A-Za-z0-9_-]{10,}/],
  ['Anthropic key', /sk-ant-[A-Za-z0-9_-]{10,}/],
  ['Stripe webhook secret', /whsec_[A-Za-z0-9_]{10,}/],
  ['Stripe secret key', /sk_(live|test)_[A-Za-z0-9]{10,}/],
];

let failures = 0;
const check = (ok, label, detail = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${!ok && detail ? `\n      ${detail}` : ''}`);
  if (!ok) failures++;
};

function findSecrets(text) {
  const found = [];
  for (const [name, value] of SECRET_VALUES) if (text.includes(value)) found.push(name);
  for (const [name, re] of PATTERNS) if (re.test(text)) found.push(name);
  return [...new Set(found)];
}

// ---------- 1. Production browser bundles ----------
if (!existsSync('.next/static')) {
  console.log('SKIP  browser bundles: run `npx next build` first to create .next/static');
} else {
  const hits = [];
  const walk = (dir) => {
    for (const name of readdirSync(dir)) {
      const p = join(dir, name);
      if (statSync(p).isDirectory()) walk(p);
      else if (/\.(js|mjs|css|html|json|map|txt)$/.test(name)) {
        const found = findSecrets(readFileSync(p, 'utf8'));
        if (found.length) hits.push(`${p}: ${found.join(', ')}`);
      }
    }
  };
  walk('.next/static');
  check(hits.length === 0, 'no secrets in production browser bundles (.next/static)', hits.slice(0, 5).join('\n      '));
}

// ---------- 2. Pages served by the running app ----------
try {
  const hits = [];
  const seen = new Set();
  for (const path of ['/', '/login', '/shortlists']) {
    const html = await (await fetch(APP + path)).text();
    const found = findSecrets(html);
    if (found.length) hits.push(`${path}: ${found.join(', ')}`);
    for (const [, src] of html.matchAll(/<script[^>]+src="([^"]+)"/g)) {
      const url = new URL(src, APP).href;
      if (seen.has(url)) continue;
      seen.add(url);
      const js = await (await fetch(url)).text();
      const inJs = findSecrets(js);
      if (inJs.length) hits.push(`${url}: ${inJs.join(', ')}`);
    }
  }
  check(hits.length === 0, `no secrets in served pages or their ${seen.size} scripts`, hits.slice(0, 5).join('\n      '));
} catch {
  console.log(`SKIP  served pages: start the app (make dev) so ${APP} responds`);
}

// ---------- 3. NEXT_PUBLIC_ variables ----------
const publicVars = Object.entries(process.env).filter(([k]) => k.startsWith('NEXT_PUBLIC_'));
const leakedPublic = publicVars.filter(([, v]) => findSecrets(v ?? '').length > 0).map(([k]) => k);
check(leakedPublic.length === 0, `no secret in NEXT_PUBLIC_ variables (${publicVars.map(([k]) => k).join(', ')})`, leakedPublic.join(', '));

// ---------- 4. Committed files and git history ----------
const tracked = execSync('git ls-files', { encoding: 'utf8' }).split('\n').filter(Boolean);
check(!tracked.some((f) => /(^|\/)\.env(\.|$)/.test(f)), 'no .env files committed', tracked.filter((f) => /\.env/.test(f)).join(', '));

for (const [name, value] of SECRET_VALUES) {
  if (value === PUBLIC_SAMPLE) {
    console.log(`SKIP  ${name} is the task's public sample secret, so finding it in data files is fine`);
    continue;
  }
  const inFiles = tracked.filter((f) => {
    try {
      const st = statSync(f);
      return st.size < 10_000_000 && readFileSync(f, 'utf8').includes(value);
    } catch {
      return false;
    }
  });
  check(inFiles.length === 0, `${name} is not in any committed file`, inFiles.join(', '));

  const commits = execSync(`git log --all --format=%h -S"${value}"`, { encoding: 'utf8' }).trim();
  check(!commits, `${name} never appeared in git history`, commits ? `commits: ${commits.split('\n').join(', ')} → rotate this key` : '');
}

console.log(failures ? `\n${failures} FAILED` : '\nNo secrets exposed');
process.exit(failures ? 1 : 0);
