import 'server-only';
import { createClient } from '@supabase/supabase-js';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;
const secretKey = process.env.SUPABASE_SECRET_KEY!;

const noSession = { persistSession: false, autoRefreshToken: false };

// Bypasses RLS. Only for things recruiters must not do themselves
// (counting searches, applying Stripe events).
export function adminClient() {
  return createClient(url, secretKey, { auth: noSession });
}

// Acts as the signed-in recruiter, so RLS applies.
export function userClient(token: string) {
  return createClient(url, publishableKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: noSession,
  });
}