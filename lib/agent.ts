// The 24/7 agent. A single always-on heartbeat paces work against the user's
// posts-per-day budget and drives each video through the pipeline:
//   queued -> scraping -> downloading -> compositing -> ready -> posting -> posted
//
// The agent is LLM-driven (GLM): it chooses queries, curates memes, writes
// captions, narrates funnily, and asks the user questions when blocked.

import path from "node:path";
import fs from "node:fs";
import {
  getConfig,
  listEnabledAccounts,
  countPostedToday,
  createJob,
  updateJob,
  listJobs,
  logActivity,
  addChat,
  listChat,
} from "./store";
import { searchShorts, downloadShort, type ShortCandidate } from "./youtube";
import { composite } from "./compositor";
import { publishVideo } from "./postpeer";
import { decideQuery, curateBest, writePost, quip, type AgentContext } from "./brain";
import type { VideoJob } from "./types";

const TICK_MS = 20_000;

let timer: NodeJS.Timeout | null = null;
let ticking = false;
// Timestamp (ms) of the last successful post, to space posts evenly.
let lastPostAt = 0;
// Guard so we only nudge the user about missing setup once per gap.
let lastNudgeAt = 0;

export function startAgent() {
  if (timer) return;
  logActivity("agent", "🤖 CelebMe agent is awake and caffeinated. Let's make you famous.");
  timer = setInterval(() => {
    void tick();
  }, TICK_MS);
  // Kick an immediate tick so the dashboard feels alive.
  void tick();
}

export function stopAgent() {
  if (timer) {
    clearInterval(timer);
    timer = null;
  }
}

export function isRunning(): boolean {
  return Boolean(timer);
}

function buildContext(): AgentContext {
  const cfg = getConfig();
  const recent = listJobs(8)
    .filter((j) => j.sourceTitle)
    .map((j) => j.sourceTitle);
  return {
    fameTopic: cfg.fameTopic,
    vibe: cfg.vibe,
    extraInstructions: cfg.extraInstructions,
    postsPerDay: cfg.postsPerDay,
    postedToday: countPostedToday(),
    recentTitles: recent,
  };
}

/** Even spacing between posts across a 24h day, with a sane floor. */
function intervalMs(postsPerDay: number): number {
  const perDay = Math.max(1, postsPerDay);
  return Math.max(60_000, Math.floor((24 * 60 * 60 * 1000) / perDay));
}

async function tick() {
  if (ticking) return;
  ticking = true;
  try {
    const cfg = getConfig();
    if (!cfg.onboarded || !cfg.agentRunning) return;

    // 1) Always push any in-flight job forward first.
    const active = inFlightJob();
    if (active) {
      await advance(active);
      return;
    }

    // 2) Decide whether it's time to start a new post.
    const accounts = listEnabledAccounts();
    if (accounts.length === 0) {
      maybeNudge("I've got zero accounts to post to. Connect one in Settings and I'll go feral. 📲");
      return;
    }
    if (!cfg.facePath || !fs.existsSync(path.join(process.cwd(), cfg.facePath))) {
      maybeNudge("I can't find your face pic 😅 Re-upload it so I can paste you onto greatness.");
      return;
    }

    const postedToday = countPostedToday();
    if (postedToday >= cfg.postsPerDay) {
      return; // Daily quota met; rest until tomorrow.
    }
    const since = Date.now() - lastPostAt;
    if (lastPostAt !== 0 && since < intervalMs(cfg.postsPerDay)) {
      return; // Too soon for the next post.
    }

    // 3) Round-robin pick an account and kick off a new job.
    const account = accounts[postedToday % accounts.length];
    const job = createJob({
      status: "queued",
      accountId: account.id,
      platform: account.platform,
    });
    logActivity("agent", await quip(cfg.fameTopic, "starting a brand new viral attempt"), job.id);
    await advance(job);
  } catch (e) {
    logActivity("error", `Tick error: ${errMsg(e)}`);
  } finally {
    ticking = false;
  }
}

function inFlightJob(): VideoJob | null {
  const jobs = listJobs(20);
  const active = jobs.find((j) =>
    ["queued", "scraping", "downloading", "compositing", "ready", "posting"].includes(j.status)
  );
  return active ?? null;
}

/** Drive a single job one step further through the pipeline. */
async function advance(job: VideoJob) {
  const ctx = buildContext();
  try {
    switch (job.status) {
      case "queued": {
        updateJob(job.id, { status: "scraping" });
        const query = await decideQuery(ctx);
        updateJob(job.id, { sourceQuery: query });
        logActivity("agent", `🔎 Hunting memes: "${query}"`, job.id);
        const candidates = await searchShorts(query, 6);
        if (candidates.length === 0) {
          fail(job, "No clips found for that query. Trying again next round.");
          return;
        }
        const { chosen, reason } = await curateBest(ctx, candidates);
        if (!chosen) {
          fail(job, "Nothing worth posting in this batch.");
          return;
        }
        saveChosen(job, chosen);
        logActivity("agent", `🍿 Picked "${truncate(chosen.title, 40)}" — ${reason}`, job.id);
        updateJob(job.id, { status: "downloading" });
        return;
      }
      case "downloading": {
        const chosen = chosenFromJob(job);
        logActivity("info", "⬇️ Downloading the chosen masterpiece...", job.id);
        const rawPath = await downloadShort(chosen);
        updateJob(job.id, { rawPath, status: "compositing" });
        return;
      }
      case "compositing": {
        const cfg = getConfig();
        const post = await writePost(ctx, job.sourceTitle);
        const facePath = path.join(process.cwd(), cfg.facePath);
        logActivity("agent", "🎭 Pasting your gorgeous face onto the meme...", job.id);
        const outputPath = await composite({
          rawVideoPath: job.rawPath,
          facePath,
          caption: post.caption,
        });
        updateJob(job.id, {
          outputPath,
          caption: post.caption,
          title: post.title,
          tags: JSON.stringify(post.tags),
          status: "ready",
        });
        logActivity("success", `✨ Masterpiece ready: "${post.title}"`, job.id);
        return;
      }
      case "ready": {
        updateJob(job.id, { status: "posting" });
        logActivity("agent", "🚀 Yeeting this to the algorithm via PostPeer...", job.id);
        const base = (process.env.APP_BASE_URL || "http://localhost:3000").replace(/\/$/, "");
        const fileName = path.basename(job.outputPath);
        const publicUrl = `${base}/api/media/${fileName}`;
        const tags = safeTags(job.tags);
        const result = await publishVideo({
          videoUrl: publicUrl,
          caption: job.caption,
          accountId: job.accountId,
          platform: job.platform,
          title: job.title,
          tags,
          visibility: "public",
        });
        const pp = result.platforms[0];
        const postUrl = pp?.platformPostUrl || "";
        if (pp && pp.status && /fail|error/i.test(pp.status)) {
          fail(job, `PostPeer reported: ${pp.error || pp.status}`);
          return;
        }
        updateJob(job.id, {
          status: "posted",
          postUrl,
          postpeerPostId: result.postId || "",
          postedAt: new Date().toISOString(),
        });
        lastPostAt = Date.now();
        logActivity("success", `📣 POSTED! You're one step closer to fame${postUrl ? ` → ${postUrl}` : ""}`, job.id);
        return;
      }
      default:
        return;
    }
  } catch (e) {
    fail(job, errMsg(e));
  }
}

function saveChosen(job: VideoJob, c: ShortCandidate) {
  updateJob(job.id, {
    sourceVideoId: c.id,
    sourceTitle: c.title,
    sourceUrl: c.url,
    sourceChannel: c.channel,
  });
}

function chosenFromJob(job: VideoJob): ShortCandidate {
  return {
    id: job.sourceVideoId,
    title: job.sourceTitle,
    url: job.sourceUrl,
    channel: job.sourceChannel,
    duration: 0,
    width: 0,
    height: 0,
  };
}

function fail(job: VideoJob, reason: string) {
  updateJob(job.id, { status: "failed", error: reason });
  logActivity("warn", `😬 Attempt fizzled: ${reason} (I'll try again)`, job.id);
}

function maybeNudge(message: string) {
  const now = Date.now();
  if (now - lastNudgeAt < 60_000) return;
  lastNudgeAt = now;
  logActivity("agent", message);
  addChat("agent", message);
}

function safeTags(raw: string): string[] {
  try {
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr.map(String).slice(0, 12) : [];
  } catch {
    return [];
  }
}

function truncate(s: string, n: number): string {
  return s.length > n ? s.slice(0, n - 1) + "…" : s;
}

function errMsg(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

// Re-export so API routes can read chat history conveniently.
export { listChat };
