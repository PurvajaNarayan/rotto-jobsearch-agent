// Decorative page background: HUD grid + a soft glow. Place inside an `isolate` wrapper.
export function HudBackground() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10">
      <div className="hud-grid absolute inset-0" />
      <div className="absolute left-1/2 top-[38%] h-[420px] w-[720px] max-w-[95vw] -translate-x-1/2 rounded-full bg-accent/10 blur-3xl" />
    </div>
  );
}