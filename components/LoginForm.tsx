'use client';

import { useState } from 'react';
import { supabase } from '@/lib/supabase/browser';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Used by both the /login page and the sign-in sheet on the search page.
export function LoginForm({ onSuccess }: { onSuccess: () => void }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [touched, setTouched] = useState(false);
  const [phase, setPhase] = useState<'form' | 'loading' | 'error'>('form');

  const emailOk = EMAIL.test(email.trim());
  const showEmailError = touched && email !== '' && !emailOk;

  async function signIn(e: React.FormEvent) {
    e.preventDefault();
    if (!emailOk || !password || phase === 'loading') return;
    setPhase('loading');
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (error) return setPhase('error');
    onSuccess();
  }

  const clearError = () => phase === 'error' && setPhase('form');
  const field = 'mt-1.5 w-full rounded-2xl border bg-white px-4 py-3 outline-none transition focus:ring-4';

  return (
    <form onSubmit={signIn} noValidate>
      <label className="block text-sm font-medium" htmlFor="email">Work email</label>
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
        className="mt-6 w-full rounded-full bg-ink py-3.5 font-medium text-white transition hover:bg-black disabled:opacity-30"
      >
        {phase === 'loading' ? 'Logging in…' : 'Log in'}
      </button>
    </form>
  );
}