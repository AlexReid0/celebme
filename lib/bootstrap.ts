// Ensures the 24/7 agent heartbeat is running inside the Node server process.
// Guarded against Next.js dev hot-reloads via a global singleton flag.

import { getConfig } from "./store";
import { startAgent, isRunning } from "./agent";

declare global {
  // eslint-disable-next-line no-var
  var __celebmeBooted: boolean | undefined;
}

export function ensureAgentBoot() {
  if (globalThis.__celebmeBooted) return;
  globalThis.__celebmeBooted = true;

  const cfg = getConfig();
  // Auto-resume the agent if the user had it running before a restart.
  if (cfg.onboarded && cfg.agentRunning && !isRunning()) {
    startAgent();
  }
}
