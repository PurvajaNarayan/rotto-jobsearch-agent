'use client';

import { useEffect } from 'react';

type Props = {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  bare?: boolean; // no built-in header: the content brings its own (title is still used for screen readers)
};

export function Sheet({ open, onClose, title, children, bare }: Props) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const close = (
    <button
      onClick={onClose}
      aria-label="Close"
      className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-lg text-muted transition hover:bg-surface"
    >
      ×
    </button>
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/30 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        className="relative max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-[28px] bg-white p-6 pb-8 shadow-2xl sm:rounded-[28px] sm:p-7"
      >
        {bare ? (
          <>
            <div className="absolute right-4 top-4">{close}</div>
            {children}
          </>
        ) : (
          <>
            <div className="flex items-center justify-between gap-4">
              <h2 className="truncate text-xl font-semibold tracking-tight">{title}</h2>
              {close}
            </div>
            <div className="mt-4">{children}</div>
          </>
        )}
      </div>
    </div>
  );
}