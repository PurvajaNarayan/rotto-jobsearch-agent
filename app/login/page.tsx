'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase/browser';
import { HudBackground } from '@/components/HudBackground';
import { Sparkle } from '@/components/HeroHeading';
import { LoginForm } from '@/components/LoginForm';

export default function LoginPage() {
  const router = useRouter();

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) router.replace('/');
    });
  }, [router]);

  return (
    <main className="relative isolate grid min-h-dvh place-items-center px-4">
      <HudBackground />
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-white shadow-sm ring-1 ring-black/5">
            <Sparkle className="h-6 w-6" />
          </span>
          <h1 className="mt-5 text-5xl font-semibold tracking-[-0.045em]">Welcome back</h1>
          <p className="mt-3 text-muted">Find candidates by describing who you want.</p>
        </div>
        <div className="rounded-[30px] bg-white/60 p-2 ring-1 ring-black/[0.06] shadow-[0_30px_80px_-30px_rgba(0,113,227,0.45)] backdrop-blur">
          <div className="rounded-[24px] bg-white p-6 shadow-sm ring-1 ring-black/[0.06]">
            <LoginForm onSuccess={() => router.replace('/')} />
          </div>
        </div>
      </div>
    </main>
  );
}