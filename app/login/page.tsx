'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase/browser';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [touched, setTouched] = useState(false);
  const [phase, setPhase] = useState<'form' | 'loading' | 'error'>('form');

  const emailOk = EMAIL.test(email.trim());
  const showEmailError = touched && email !== '' && !emailOk;

  // Already signed in → straight to search.
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) router.replace('/');
    });
  }, [router]);

  async function signIn(e: React.FormEvent) {
    e.preventDefault();
    if (!emailOk || !password || phase === 'loading') return;
    setPhase('loading');
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (error) return setPhase('error');
    router.replace('/');
  }

  const clearError = () => phase === 'error' && setPhase('form');
  const field =
    'mt-1.5 w-full rounded-xl border bg-white px-4 py-3 outline-none transition focus:ring-4';

  return (
    <main className="grid min-h-dvh place-items-center bg-surface px-4">
      <form onSubmit={signIn} noValidate className="w-full max-w-sm rounded-3xl bg-white p-8 shadow-sm">
        <h1 className="text-3xl font-semibold tracking-tight">Sign in</h1>
        <p className="mt-2 text-muted">Find candidates by describing who you want.</p>

        <label className="mt-8 block text-sm font-medium" htmlFor="email">Work email</label>
        <input
          id="email"
          type="email"
          autoComplete="email"
          value={email}
          onBlur={() => setTouched(true)}
          onChange={(e) => {
            setEmail(e.target.value);
            clearError();
          }}
          aria-invalid={showEmailError}
          className={`${field} ${
            showEmailError ? 'border-danger focus:ring-danger/15' : 'border-line focus:border-accent focus:ring-accent/15'
          }`}
        />
        {showEmailError && <p className="mt-1.5 text-sm text-danger">Enter a valid email address.</p>}

        <label className="mt-4 block text-sm font-medium" htmlFor="password">Password</label>
        <input
          id="password"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => {
            setPassword(e.target.value);
            clearError();
          }}
          aria-invalid={phase === 'error'}
          className={`${field} ${
            phase === 'error' ? 'border-danger focus:ring-danger/15' : 'border-line focus:border-accent focus:ring-accent/15'
          }`}
        />
        {phase === 'error' && (
          <p className="mt-1.5 text-sm text-danger" role="alert">That email and password don’t match.</p>
        )}

        <button
          disabled={!emailOk || !password || phase === 'loading'}
          className="mt-6 w-full rounded-full bg-accent py-3 font-medium text-white transition hover:bg-accent-hover disabled:opacity-40"
        >
          {phase === 'loading' ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
    </main>
  );
}