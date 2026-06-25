// PostPeer API client.
// Docs: https://www.postpeer.dev/docs
// Auth: every request sends the user's access key in the `x-access-key` header.

import { getConfig } from "./store";

const BASE = "https://api.postpeer.dev/v1";

export interface PostPeerIntegration {
  id: string;
  platform: string;
  displayName?: string;
  name?: string;
  username?: string;
  handle?: string;
  avatarUrl?: string;
  profileImageUrl?: string;
}

export interface PublishResultPlatform {
  platform: string;
  status: string;
  platformPostId?: string;
  platformPostUrl?: string;
  error?: string;
}

export interface PublishResult {
  postId?: string;
  status?: string;
  platforms: PublishResultPlatform[];
  raw: unknown;
}

function keyOrThrow(explicit?: string): string {
  const key = explicit || getConfig().postpeerKey;
  if (!key) throw new Error("No PostPeer access key configured");
  return key;
}

async function ppFetch(path: string, key: string, init?: RequestInit) {
  const res = await fetch(`${BASE}${path}`, {
    ...init,
    headers: {
      "x-access-key": key,
      "content-type": "application/json",
      ...(init?.headers || {}),
    },
  });
  const text = await res.text();
  let json: unknown = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = text;
  }
  return { res, json };
}

/** Verify a key works by listing integrations. Returns accounts on success. */
export async function verifyKey(key: string): Promise<{ ok: boolean; accounts: PostPeerIntegration[]; error?: string }> {
  try {
    const accounts = await listIntegrations(key);
    return { ok: true, accounts };
  } catch (e) {
    return { ok: false, accounts: [], error: e instanceof Error ? e.message : String(e) };
  }
}

/** List connected social accounts for this PostPeer project. */
export async function listIntegrations(explicitKey?: string): Promise<PostPeerIntegration[]> {
  const key = keyOrThrow(explicitKey);
  const { res, json } = await ppFetch("/connect/integrations", key);
  if (!res.ok) {
    throw new Error(`PostPeer integrations failed (${res.status}): ${stringify(json)}`);
  }
  // The API may return either an array or { data: [...] } / { integrations: [...] }.
  const arr = normalizeArray(json);
  return arr.map((a) => normalizeIntegration(a));
}

/**
 * Begin connecting a new account on `platform`. Returns an OAuth URL that the
 * user must visit to authorize. PostPeer handles all the OAuth complexity.
 */
export async function getConnectUrl(platform: string, explicitKey?: string): Promise<string> {
  const key = keyOrThrow(explicitKey);
  const { res, json } = await ppFetch(`/connect/${encodeURIComponent(platform)}`, key);
  if (!res.ok) {
    throw new Error(`PostPeer connect failed (${res.status}): ${stringify(json)}`);
  }
  const url = extractUrl(json);
  if (!url) throw new Error("PostPeer did not return an OAuth URL");
  return url;
}

export interface PublishParams {
  videoUrl: string;
  caption: string;
  accountId: string;
  platform: string;
  title?: string;
  tags?: string[];
  visibility?: "public" | "unlisted" | "private";
}

/** Publish a video to a single connected account. */
export async function publishVideo(params: PublishParams, explicitKey?: string): Promise<PublishResult> {
  const key = keyOrThrow(explicitKey);

  const platformSpecificData: Record<string, unknown> = {};
  if (isYouTubeLike(params.platform)) {
    platformSpecificData.title = (params.title || params.caption).slice(0, 100);
    platformSpecificData.visibility = params.visibility ?? "public";
    platformSpecificData.privacyStatus = params.visibility ?? "public";
    if (params.tags?.length) platformSpecificData.tags = params.tags.slice(0, 15);
  }

  const body = {
    content: params.caption,
    mediaItems: [{ type: "video", url: params.videoUrl }],
    platforms: [
      {
        platform: params.platform,
        accountId: params.accountId,
        ...(Object.keys(platformSpecificData).length
          ? { platformSpecificData }
          : {}),
      },
    ],
    publishNow: true,
  };

  const { res, json } = await ppFetch("/posts", key, {
    method: "POST",
    body: JSON.stringify(body),
  });

  // 200 = success, 207 = partial. Anything else is an error.
  if (!res.ok && res.status !== 207) {
    throw new Error(`PostPeer publish failed (${res.status}): ${stringify(json)}`);
  }

  return normalizePublish(json);
}

// ---------------- helpers ----------------

function isYouTubeLike(platform: string): boolean {
  return platform.startsWith("youtube");
}

function normalizeArray(json: unknown): Record<string, unknown>[] {
  if (Array.isArray(json)) return json as Record<string, unknown>[];
  if (json && typeof json === "object") {
    const obj = json as Record<string, unknown>;
    for (const key of ["data", "integrations", "accounts", "results"]) {
      if (Array.isArray(obj[key])) return obj[key] as Record<string, unknown>[];
    }
  }
  return [];
}

function normalizeIntegration(a: Record<string, unknown>): PostPeerIntegration {
  const get = (k: string) => (typeof a[k] === "string" ? (a[k] as string) : undefined);
  return {
    id: get("id") || get("accountId") || get("_id") || "",
    platform: get("platform") || get("provider") || get("type") || "unknown",
    displayName: get("displayName") || get("name"),
    username: get("username") || get("handle") || get("screenName"),
    avatarUrl: get("avatarUrl") || get("profileImageUrl") || get("avatar"),
  };
}

function normalizePublish(json: unknown): PublishResult {
  const root =
    json && typeof json === "object" && "data" in (json as Record<string, unknown>)
      ? ((json as Record<string, unknown>).data as Record<string, unknown>)
      : (json as Record<string, unknown>);

  const platformsRaw = Array.isArray(root?.platforms) ? (root.platforms as Record<string, unknown>[]) : [];
  const platforms: PublishResultPlatform[] = platformsRaw.map((p) => ({
    platform: String(p.platform ?? ""),
    status: String(p.status ?? ""),
    platformPostId: typeof p.platformPostId === "string" ? p.platformPostId : undefined,
    platformPostUrl:
      typeof p.platformPostUrl === "string"
        ? p.platformPostUrl
        : typeof p.post_url === "string"
          ? (p.post_url as string)
          : undefined,
    error: typeof p.error === "string" ? p.error : undefined,
  }));

  return {
    postId: typeof root?.postId === "string" ? root.postId : typeof root?.id === "string" ? root.id : undefined,
    status: typeof root?.status === "string" ? root.status : undefined,
    platforms,
    raw: json,
  };
}

function extractUrl(json: unknown): string | undefined {
  if (typeof json === "string" && json.startsWith("http")) return json;
  if (json && typeof json === "object") {
    const obj = json as Record<string, unknown>;
    for (const key of ["url", "oauthUrl", "authUrl", "connectUrl", "redirectUrl"]) {
      if (typeof obj[key] === "string") return obj[key] as string;
    }
    if (obj.data && typeof obj.data === "object") return extractUrl(obj.data);
  }
  return undefined;
}

function stringify(v: unknown): string {
  try {
    return typeof v === "string" ? v : JSON.stringify(v);
  } catch {
    return String(v);
  }
}
