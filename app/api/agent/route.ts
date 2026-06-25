import { NextRequest, NextResponse } from "next/server";
import { getConfig, updateConfig, logActivity } from "@/lib/store";
import { startAgent, stopAgent, isRunning } from "@/lib/agent";

export const dynamic = "force-dynamic";

// Pause / resume the 24/7 agent.
export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => ({}))) as { action?: "start" | "stop" };
  if (body.action === "stop") {
    updateConfig({ agentRunning: 0 });
    stopAgent();
    logActivity("agent", "⏸️ Paused. The memes will wait for you (impatiently).");
  } else if (body.action === "start") {
    const cfg = getConfig();
    if (!cfg.onboarded) {
      return NextResponse.json({ ok: false, error: "Finish onboarding first." }, { status: 400 });
    }
    updateConfig({ agentRunning: 1 });
    startAgent();
    logActivity("agent", "▶️ Back on the grind. Fame waits for no one.");
  }
  return NextResponse.json({ ok: true, running: isRunning() });
}
