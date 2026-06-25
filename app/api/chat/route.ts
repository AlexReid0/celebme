import { NextRequest, NextResponse } from "next/server";
import { getConfig, updateConfig, addChat, listChat, logActivity } from "@/lib/store";
import { chatRespond } from "@/lib/brain";
import { startAgent, stopAgent } from "@/lib/agent";

export const dynamic = "force-dynamic";

// Returns chat history.
export async function GET() {
  return NextResponse.json({ ok: true, messages: listChat(100) });
}

// User sends a message; agent replies and may change its own settings.
export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => ({}))) as { message?: string };
  const message = (body.message || "").trim();
  if (!message) return NextResponse.json({ ok: false, error: "Empty message" }, { status: 400 });

  addChat("user", message);

  const cfg = getConfig();
  const history = listChat(20);
  const decision = await chatRespond(cfg, history, message);

  // Apply any settings changes the agent decided on.
  if (decision.changes && Object.keys(decision.changes).length) {
    updateConfig(decision.changes);
    if (decision.changes.agentRunning === 0) stopAgent();
    if (decision.changes.agentRunning === 1) startAgent();
    logActivity("agent", `⚙️ Settings updated via chat: ${JSON.stringify(decision.changes)}`);
  }

  const reply = addChat("agent", decision.reply);
  return NextResponse.json({ ok: true, reply, config: getConfig() });
}
