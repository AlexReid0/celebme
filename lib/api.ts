// Client-side fetch helpers + shared types mirroring the status API shape.

export interface AccountDTO {
  id: string;
  platform: string;
  displayName: string;
  username: string;
  avatarUrl: string;
  enabled: number;
}

export interface JobDTO {
  id: string;
  status: string;
  sourceQuery: string;
  sourceTitle: string;
  sourceUrl: string;
  sourceChannel: string;
  caption: string;
  title: string;
  platform: string;
  postUrl: string;
  error: string;
  createdAt: string;
  postedAt: string | null;
  outputPath: string;
}

export interface ActivityDTO {
  id: number;
  level: string;
  message: string;
  jobId: string | null;
  createdAt: string;
}

export interface StatusDTO {
  config: {
    onboarded: number;
    fameTopic: string;
    vibe: string;
    postsPerDay: number;
    agentRunning: number;
    hasFace: boolean;
    hasKey: boolean;
    extraInstructions: string;
  };
  agentRunning: boolean;
  llmLive: boolean;
  accounts: AccountDTO[];
  jobs: JobDTO[];
  inProgress: JobDTO[];
  posted: JobDTO[];
  activity: ActivityDTO[];
  stats: {
    postedToday: number;
    postedTotal: number;
    queued: number;
    failed: number;
    accounts: number;
    postsPerDay: number;
  };
}

export interface ChatMessageDTO {
  id: number;
  role: "user" | "agent";
  content: string;
  createdAt: string;
}

async function jsonFetch<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: { "Content-Type": "application/json", ...(init?.headers || {}) },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data as { error?: string }).error || `Request failed (${res.status})`);
  return data as T;
}

export const api = {
  status: () => jsonFetch<StatusDTO>("/api/status"),
  onboard: (body: Record<string, unknown>) =>
    jsonFetch<{ ok: boolean }>("/api/onboard", { method: "POST", body: JSON.stringify(body) }),
  uploadFace: async (file: File) => {
    const fd = new FormData();
    fd.append("face", file);
    const res = await fetch("/api/face", { method: "POST", body: fd });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error((data as { error?: string }).error || "Upload failed");
    return data as { ok: boolean; facePath: string };
  },
  accounts: () => jsonFetch<{ accounts: AccountDTO[]; synced: boolean; error?: string }>("/api/accounts"),
  toggleAccount: (id: string, enabled: boolean) =>
    jsonFetch<{ accounts: AccountDTO[] }>("/api/accounts", {
      method: "PATCH",
      body: JSON.stringify({ id, enabled }),
    }),
  connect: (platform: string) =>
    jsonFetch<{ url: string }>("/api/accounts/connect", {
      method: "POST",
      body: JSON.stringify({ platform }),
    }),
  agent: (action: "start" | "stop") =>
    jsonFetch<{ running: boolean }>("/api/agent", { method: "POST", body: JSON.stringify({ action }) }),
  chatHistory: () => jsonFetch<{ messages: ChatMessageDTO[] }>("/api/chat"),
  chatSend: (message: string) =>
    jsonFetch<{ reply: ChatMessageDTO }>("/api/chat", { method: "POST", body: JSON.stringify({ message }) }),
};
