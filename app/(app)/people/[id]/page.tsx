'use client';

import { useParams, useRouter } from 'next/navigation';
import { PersonDetail } from '@/components/PersonDetail';

export default function PersonPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const back = () => (window.history.length > 1 ? router.back() : router.push('/'));

  return (
    <div className="mx-auto max-w-3xl pt-6">
      <button onClick={back} className="-ml-2 mb-6 rounded-full px-2 py-1 text-sm text-accent hover:bg-accent/5">
        ‹ Back
      </button>
      <PersonDetail id={id} />
    </div>
  );
}