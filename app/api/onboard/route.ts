import { NextRequest, NextResponse } from "next/server";
import { getConfig, updateConfig, logActivity, addChat } from "@/lib/store";
import { verifyKey } from "@/lib/postpeer";
import { startAgent } from "@/lib/agent";

export const dynamic = "force-dynamic";

// Saves onboarding settings. Verifies the PostPeer key if provided.
export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => ({}))) as {
    postpeerKey?: string;
    fameTopic?: string;
    vibe?: string;
    postsPerDay?: number;
    complete?: boolean;
  };

  const patch: Record<string, unknown> = {};

  if (typeof body.postpeerKey === "string" && body.postpeerKey.trim()) {
    const key = body.postpeerKey.trim();
    const check = await verifyKey(key);
    if (!check.ok) {
      return NextResponse.json(
        { ok: false, error: `That PostPeer key didn't work: ${check.error}` },
        { status: 400 }
      );
    }
    patch.postpeerKey = key;
  }

  if (typeof body.fameTopic === "string") patch.fameTopic = body.fameTopic.trim().slice(0, 120);
  if (typeof body.vibe === "string") patch.vibe = body.vibe.trim().slice(0, 200);
  if (typeof body.postsPerDay === "number") {
    patch.postsPerDay = Math.max(1, Math.min(48, Math.round(body.postsPerDay)));
  }

  updateConfig(patch);

  if (body.complete) {
    const cfg = getConfig();
    if (!cfg.postpeerKey) {
      return NextResponse.json({ ok: false, error: "Add your PostPeer key first." }, { status: 400 });
    }
    if (!cfg.facePath) {
      return NextResponse.json({ ok: false, error: "Upload your face first." }, { status: 400 });
    }
    if (!cfg.fameTopic) {
      return NextResponse.json({ ok: false, error: "Tell me what you want to be famous for." }, { status: 400 });
    }
    updateConfig({ onboarded: 1, agentRunning: 1 });
    logActivity("agent", "🎬 Onboarding complete. The fame factory is officially ON.");
    addChat(
      "agent",
      `Locked in. You want to be famous for "${getConfig().fameTopic}" — say less. I'm scraping memes and posting ${getConfig().postsPerDay}x/day. Sit back and get famous. 😎`
    );
    startAgent();
  }

  return NextResponse.json({ ok: true, config: getConfig() });
}
