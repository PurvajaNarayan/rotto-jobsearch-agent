'use client';

export function ResultsSkeleton() {
  return (
    <ul aria-label="Loading results" className="mt-6 space-y-1">
      {Array.from({ length: 5 }).map((_, i) => (
        <li key={i} className="flex animate-pulse gap-4 px-4 py-4">
          <div className="h-12 w-12 shrink-0 rounded-full bg-surface" />
          <div className="flex-1 space-y-2 pt-1">
            <div className="h-4 w-1/3 rounded bg-surface" />
            <div className="h-3 w-2/3 rounded bg-surface" />
            <div className="h-3 w-1/2 rounded bg-surface" />
          </div>
        </li>
      ))}
    </ul>
  );
}

export function EmptyState({ unsupported }: { unsupported: string[] }) {
  return (
    <div className="mt-6 rounded-3xl bg-surface px-6 py-10 text-center">
      <p className="text-lg font-medium">No one matches</p>
      <p className="mx-auto mt-2 max-w-sm text-muted">
        {unsupported.length
          ? `We can't filter on ${unsupported.join(', ')}, so rather than guess, we showed no one. Remove that filter to see everyone else who matches.`
          : 'Try removing a filter to widen the search.'}
      </p>
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="mt-6 rounded-3xl bg-surface px-6 py-10 text-center" role="alert">
      <p className="text-lg font-medium">Something went wrong</p>
      <p className="mx-auto mt-2 max-w-sm text-muted">{message}</p>
      <button
        onClick={onRetry}
        className="mt-5 rounded-full bg-accent px-5 py-2.5 text-sm font-medium text-white hover:bg-accent-hover"
      >
        Try again
      </button>
    </div>
  );
}

export function LimitNotice({ onUpgrade }: { onUpgrade: () => void }) {
  return (
    <div className="mt-4 flex flex-col gap-3 rounded-2xl bg-accent/5 p-4 sm:flex-row sm:items-center" role="status">
      <p className="flex-1 text-sm">
        <span className="font-medium">You've used your free search.</span>{' '}
        <span className="text-muted">Upgrade to keep searching. Paging through your results stays free.</span>
      </p>
      <button
        onClick={onUpgrade}
        className="shrink-0 rounded-full bg-accent px-4 py-2 text-sm font-medium text-white hover:bg-accent-hover"
      >
        Upgrade
      </button>
    </div>
  );
}