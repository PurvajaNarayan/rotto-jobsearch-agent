import { createClient } from '@supabase/supabase-js';

process.loadEnvFile('.env.local');
const URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const APP = 'http://localhost:3000';

async function signIn(email) {
  const sb = createClient(URL, KEY, { auth: { persistSession: false } });
  const { data, error } = await sb.auth.signInWithPassword({ email, password: 'rotto-assessment' });
  if (error) throw error;
  return { sb, token: data.session.access_token };
}

let failures = 0;
const check = (ok, label) => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}`);
  if (!ok) failures++;
};

const acme = await signIn('recruiter@acme.test');
const globex = await signIn('recruiter@globex.test');
const api = (token, path, init = {}) =>
  fetch(APP + path, { ...init, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', ...init.headers } });

// Acme creates data
const list = await (await api(acme.token, '/api/shortlists', { method: 'POST', body: JSON.stringify({ name: 'Acme secret list' }) })).json();
const saved = await (await api(acme.token, '/api/saved-briefs', { method: 'POST', body: JSON.stringify({ brief: 'acme secret', filters: { cities: ['Boston'] } }) })).json();

// --- Globex through the API ---
const gLists = await (await api(globex.token, '/api/shortlists')).json();
check(!gLists.some((s) => s.id === list.id), 'API: globex list does not include acme shortlist');
check((await api(globex.token, `/api/shortlists/${list.id}`)).status === 404, 'API: globex cannot read acme shortlist');
check((await api(globex.token, `/api/shortlists/${list.id}`, { method: 'PATCH', body: JSON.stringify({ name: 'hacked' }) })).status === 404, 'API: globex cannot rename acme shortlist');
check((await api(globex.token, `/api/shortlists/${list.id}/people/cand_0002`, { method: 'POST' })).status === 404, 'API: globex cannot add to acme shortlist');
check((await api(globex.token, `/api/shortlists/${list.id}`, { method: 'DELETE' })).status === 404, 'API: globex cannot delete acme shortlist');
const gSaved = await (await api(globex.token, '/api/saved-briefs')).json();
check(!gSaved.some((s) => s.id === saved.id), 'API: globex cannot see acme saved searches');

// --- Globex directly through Supabase with its own token ---
const g = globex.sb;
const r1 = await g.from('shortlists').select('*').eq('id', list.id);
check(!r1.data?.length, 'Supabase: globex cannot select acme shortlist');
const r2 = await g.from('shortlists').update({ name: 'hacked' }).eq('id', list.id).select();
check(!r2.data?.length, 'Supabase: globex cannot update acme shortlist');
const r3 = await g.from('shortlists').delete().eq('id', list.id).select();
check(!r3.data?.length, 'Supabase: globex cannot delete acme shortlist');
const r4 = await g.from('shortlists').insert({ company_id: 'acme', name: 'planted' }).select();
check(!!r4.error, 'Supabase: globex cannot create a shortlist for acme');
const r5 = await g.from('shortlist_people').insert({ shortlist_id: list.id, candidate_id: 'cand_0003' }).select();
check(!!r5.error, 'Supabase: globex cannot add people to acme shortlist');
const r6 = await g.from('saved_briefs').select('*');
check(!r6.data?.some((s) => s.id === saved.id), 'Supabase: globex cannot read acme saved searches');
const r7 = await g.from('companies').update({ searches_used: 0, subscription_status: 'active' }).eq('id', 'globex').select();
check(!r7.data?.length, 'Supabase: globex cannot change its own plan or search count');
const r8 = await g.from('stripe_events').select('*');
check(!r8.data?.length, 'Supabase: stripe_events is invisible');

// Acme's data is untouched
const after = await (await api(acme.token, `/api/shortlists/${list.id}`)).json();
check(after.name === 'Acme secret list', 'Acme shortlist unchanged');

// Clean up the test data
await api(acme.token, `/api/shortlists/${list.id}`, { method: 'DELETE' });
await api(acme.token, `/api/saved-briefs/${saved.id}`, { method: 'DELETE' });

console.log(failures ? `\n${failures} FAILED` : '\nAll checks passed');
process.exit(failures ? 1 : 0);