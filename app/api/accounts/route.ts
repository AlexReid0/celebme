import { NextRequest, NextResponse } from "next/server";
import { getConfig, listAccounts, upsertAccount, setAccountEnabled, logActivity } from "@/lib/store";
import { listIntegrations } from "@/lib/postpeer";

export const dynamic = "force-dynamic";

// List connected accounts, syncing fresh from PostPeer.
export async function GET() {
  const cfg = getConfig();
  if (!cfg.postpeerKey) {
    return NextResponse.json({ ok: true, accounts: listAccounts(), synced: false });
  }
  try {
    const integrations = await listIntegrations();
    for (const i of integrations) {
      if (!i.id) continue;
      upsertAccount({
        id: i.id,
        platform: i.platform,
        displayName: i.displayName || "",
        username: i.username || "",
        avatarUrl: i.avatarUrl || "",
      });
    }
    if (integrations.length) {
      logActivity("info", `🔗 Synced ${integrations.length} connected account(s) from PostPeer.`);
    }
    return NextResponse.json({ ok: true, accounts: listAccounts(), synced: true });
  } catch (e) {
    return NextResponse.json({
      ok: true,
      accounts: listAccounts(),
      synced: false,
      error: e instanceof Error ? e.message : String(e),
    });
  }
}

// Toggle an account on/off for posting.
export async function PATCH(req: NextRequest) {
  const body = (await req.json().catch(() => ({}))) as { id?: string; enabled?: boolean };
  if (!body.id) return NextResponse.json({ ok: false, error: "Missing id" }, { status: 400 });
  setAccountEnabled(body.id, Boolean(body.enabled));
  return NextResponse.json({ ok: true, accounts: listAccounts() });
}
