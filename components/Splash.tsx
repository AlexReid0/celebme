import { Logo } from "./Logo";

export function Splash() {
  return (
    <main className="grid min-h-screen place-items-center bg-snap-black">
      <div className="flex flex-col items-center gap-4">
        <div className="animate-wiggle">
          <Logo size="lg" />
        </div>
        <p className="text-sm font-semibold text-snap-cloud/50">Warming up the fame machine…</p>
        <div className="mt-2 h-1.5 w-40 overflow-hidden rounded-full bg-snap-smoke">
          <div className="h-full w-1/3 animate-pulse-fast rounded-full bg-snap-yellow" />
        </div>
      </div>
    </main>
  );
}
