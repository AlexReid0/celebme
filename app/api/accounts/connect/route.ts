import { NextRequest, NextResponse } from "next/server";
import { getConfig } from "@/lib/store";
import { getConnectUrl } from "@/lib/postpeer";

export const dynamic = "force-dynamic";

// Returns a PostPeer OAuth URL to connect a new social account.
export async function POST(req: NextRequest) {
  const cfg = getConfig();
  if (!cfg.postpeerKey) {
    return NextResponse.json({ ok: false, error: "Add your PostPeer key first." }, { status: 400 });
  }
  const body = (await req.json().catch(() => ({}))) as { platform?: string };
  const platform = (body.platform || "youtube").trim();
  try {
    const url = await getConnectUrl(platform);
    return NextResponse.json({ ok: true, url });
  } catch (e) {
    return NextResponse.json(
      { ok: false, error: e instanceof Error ? e.message : String(e) },
      { status: 502 }
    );
  }
}
