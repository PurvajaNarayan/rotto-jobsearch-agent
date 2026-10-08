'use client';

import { useState } from 'react';

export function Avatar({ src, name, size = 48 }: { src: string | null; name: string; size?: number }) {
  const [failed, setFailed] = useState(false);
  const initials = name.split(' ').map((p) => p[0]).slice(0, 2).join('');
  const style = { width: size, height: size };

  if (!src || failed) {
    return (
      <div style={style} className="grid shrink-0 place-items-center rounded-full bg-surface text-sm font-medium text-muted">
        {initials}
      </div>
    );
  }
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt="" style={style} onError={() => setFailed(true)} className="shrink-0 rounded-full bg-surface" />;
}