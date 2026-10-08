'use client';

export function UpgradeDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/30 p-4 backdrop-blur-sm sm:items-center"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="upgrade-title"
    >
      <div
        className="w-full max-w-md rounded-3xl bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="upgrade-title" className="text-2xl font-semibold tracking-tight">
          Upgrade to Paid
        </h2>
        <p className="mt-3 text-muted">
          The free plan includes one search. The paid plan gives your whole company unlimited
          searches.
        </p>
        <p className="mt-3 text-muted">
          To upgrade, your company subscribes through Stripe. As soon as the subscription is active,
          your plan switches to Paid automatically. There's nothing else to do here.
        </p>
        <p className="mt-3 text-sm text-muted">Paging through results never uses a search.</p>
        <button
          onClick={onClose}
          className="mt-6 w-full rounded-full bg-accent py-3 font-medium text-white hover:bg-accent-hover"
        >
          Got it
        </button>
      </div>
    </div>
  );
}