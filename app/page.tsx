"use client";

import { useEffect, useState } from "react";
import { api, type StatusDTO } from "@/lib/api";
import { Onboarding } from "@/components/Onboarding";
import { Dashboard } from "@/components/Dashboard";
import { Splash } from "@/components/Splash";

export default function Home() {
  const [status, setStatus] = useState<StatusDTO | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    try {
      const s = await api.status();
      setStatus(s);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load");
    }
  }

  useEffect(() => {
    load();
  }, []);

  if (error && !status) {
    return (
      <main className="grid min-h-screen place-items-center p-6">
        <div className="snap-card max-w-md p-8 text-center">
          <p className="text-2xl font-black text-snap-yellow">Yikes.</p>
          <p className="mt-2 text-snap-cloud/70">{error}</p>
          <button onClick={load} className="snap-btn mt-6">
            Try again
          </button>
        </div>
      </main>
    );
  }

  if (!status) return <Splash />;

  if (!status.config.onboarded) {
    return <Onboarding onDone={load} />;
  }

  return <Dashboard initial={status} />;
}
