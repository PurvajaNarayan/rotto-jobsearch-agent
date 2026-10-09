import { supabase } from '@/lib/supabase/browser';

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;

  const res = await fetch(path, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...init.headers,
    },
  });

const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    // Expired or invalid sign-in: forget it locally. The shell then shows the public start screen.
    if (res.status === 401 && token) await supabase.auth.signOut({ scope: 'local' });
    throw new ApiError(res.status, body.error ?? 'Something went wrong. Please try again.');
  }
  return body as T;
}