import { getDb } from "./db";
import type {
  AppConfig,
  SocialAccount,
  VideoJob,
  ActivityEntry,
  ChatMessage,
  JobStatus,
  ActivityLevel,
} from "./types";
import crypto from "node:crypto";

// ---------- Config ----------

export function getConfig(): AppConfig {
  const db = getDb();
  return db.prepare("SELECT * FROM config WHERE id = 1").get() as AppConfig;
}

export function updateConfig(patch: Partial<AppConfig>): AppConfig {
  const db = getDb();
  const allowed: (keyof AppConfig)[] = [
    "onboarded",
    "postpeerKey",
    "facePath",
    "fameTopic",
    "vibe",
    "postsPerDay",
    "agentRunning",
    "extraInstructions",
  ];
  const sets: string[] = [];
  const values: unknown[] = [];
  for (const key of allowed) {
    if (key in patch && patch[key] !== undefined) {
      sets.push(`${key} = ?`);
      values.push(patch[key]);
    }
  }
  if (sets.length === 0) return getConfig();
  sets.push("updatedAt = datetime('now')");
  db.prepare(`UPDATE config SET ${sets.join(", ")} WHERE id = 1`).run(...values);
  return getConfig();
}

// ---------- Accounts ----------

export function upsertAccount(acc: Omit<SocialAccount, "connectedAt" | "enabled"> & { enabled?: number }) {
  const db = getDb();
  db.prepare(
    `INSERT INTO accounts (id, platform, displayName, username, avatarUrl, enabled)
     VALUES (@id, @platform, @displayName, @username, @avatarUrl, @enabled)
     ON CONFLICT(id) DO UPDATE SET
       platform = excluded.platform,
       displayName = excluded.displayName,
       username = excluded.username,
       avatarUrl = excluded.avatarUrl`
  ).run({
    id: acc.id,
    platform: acc.platform,
    displayName: acc.displayName ?? "",
    username: acc.username ?? "",
    avatarUrl: acc.avatarUrl ?? "",
    enabled: acc.enabled ?? 1,
  });
}

export function listAccounts(): SocialAccount[] {
  const db = getDb();
  return db.prepare("SELECT * FROM accounts ORDER BY connectedAt ASC").all() as SocialAccount[];
}

export function listEnabledAccounts(): SocialAccount[] {
  const db = getDb();
  return db
    .prepare("SELECT * FROM accounts WHERE enabled = 1 ORDER BY connectedAt ASC")
    .all() as SocialAccount[];
}

export function setAccountEnabled(id: string, enabled: boolean) {
  getDb().prepare("UPDATE accounts SET enabled = ? WHERE id = ?").run(enabled ? 1 : 0, id);
}

// ---------- Jobs ----------

export function createJob(partial: Partial<VideoJob>): VideoJob {
  const db = getDb();
  const id = partial.id ?? "job_" + crypto.randomBytes(6).toString("hex");
  db.prepare(
    `INSERT INTO jobs (id, status, sourceQuery, accountId, platform)
     VALUES (@id, @status, @sourceQuery, @accountId, @platform)`
  ).run({
    id,
    status: partial.status ?? "queued",
    sourceQuery: partial.sourceQuery ?? "",
    accountId: partial.accountId ?? "",
    platform: partial.platform ?? "",
  });
  return getJob(id)!;
}

export function getJob(id: string): VideoJob | undefined {
  return getDb().prepare("SELECT * FROM jobs WHERE id = ?").get(id) as VideoJob | undefined;
}

export function updateJob(id: string, patch: Partial<VideoJob>): VideoJob | undefined {
  const db = getDb();
  const allowed: (keyof VideoJob)[] = [
    "status",
    "sourceQuery",
    "sourceVideoId",
    "sourceTitle",
    "sourceUrl",
    "sourceChannel",
    "rawPath",
    "outputPath",
    "caption",
    "title",
    "tags",
    "accountId",
    "platform",
    "postUrl",
    "postpeerPostId",
    "error",
    "postedAt",
  ];
  const sets: string[] = [];
  const values: unknown[] = [];
  for (const key of allowed) {
    if (key in patch && patch[key] !== undefined) {
      sets.push(`${key} = ?`);
      values.push(patch[key]);
    }
  }
  if (sets.length > 0) {
    sets.push("updatedAt = datetime('now')");
    db.prepare(`UPDATE jobs SET ${sets.join(", ")} WHERE id = ?`).run(...values, id);
  }
  return getJob(id);
}

export function listJobs(limit = 100): VideoJob[] {
  return getDb()
    .prepare("SELECT * FROM jobs ORDER BY createdAt DESC LIMIT ?")
    .all(limit) as VideoJob[];
}

export function listJobsByStatus(status: JobStatus, limit = 50): VideoJob[] {
  return getDb()
    .prepare("SELECT * FROM jobs WHERE status = ? ORDER BY createdAt ASC LIMIT ?")
    .all(status, limit) as VideoJob[];
}

export function countJobsByStatus(status: JobStatus): number {
  const row = getDb()
    .prepare("SELECT COUNT(*) as c FROM jobs WHERE status = ?")
    .get(status) as { c: number };
  return row.c;
}

export function countPostedToday(): number {
  const row = getDb()
    .prepare(
      "SELECT COUNT(*) as c FROM jobs WHERE status = 'posted' AND date(postedAt) = date('now')"
    )
    .get() as { c: number };
  return row.c;
}

export function listPostedJobs(limit = 50): VideoJob[] {
  return getDb()
    .prepare("SELECT * FROM jobs WHERE status = 'posted' ORDER BY postedAt DESC LIMIT ?")
    .all(limit) as VideoJob[];
}

// ---------- Activity ----------

export function logActivity(level: ActivityLevel, message: string, jobId?: string) {
  getDb()
    .prepare("INSERT INTO activity (level, message, jobId) VALUES (?, ?, ?)")
    .run(level, message, jobId ?? null);
}

export function listActivity(limit = 80): ActivityEntry[] {
  return getDb()
    .prepare("SELECT * FROM activity ORDER BY id DESC LIMIT ?")
    .all(limit) as ActivityEntry[];
}

// ---------- Chat ----------

export function addChat(role: "user" | "agent", content: string): ChatMessage {
  const db = getDb();
  const info = db
    .prepare("INSERT INTO chat (role, content) VALUES (?, ?)")
    .run(role, content);
  return db.prepare("SELECT * FROM chat WHERE id = ?").get(info.lastInsertRowid) as ChatMessage;
}

export function listChat(limit = 100): ChatMessage[] {
  const rows = getDb()
    .prepare("SELECT * FROM chat ORDER BY id DESC LIMIT ?")
    .all(limit) as ChatMessage[];
  return rows.reverse();
}
