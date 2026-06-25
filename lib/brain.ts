// The agent's decision-making layer. These functions wrap the GLM model and
// make the real calls: which queries to scrape, whether a meme is worth
// posting, what caption to write, and how to respond to the user in chat.
// Every function degrades gracefully to deterministic behavior with no key.

import { llmEnabled, llmChat, llmComplete, parseJsonLoose } from "./llm";
import {
  fallbackQueries,
  fallbackCaption,
  fallbackChatReply,
  fallbackQuip,
} from "./llm";
import type { ShortCandidate } from "./youtube";
import type { AppConfig, ChatMessage } from "./types";

export interface AgentContext {
  fameTopic: string;
  vibe: string;
  extraInstructions: string;
  postsPerDay: number;
  postedToday: number;
  recentTitles: string[];
}

/** Decide the next search query to hunt for a viral meme clip. */
export async function decideQuery(ctx: AgentContext): Promise<string> {
  const fallbacks = fallbackQueries(ctx.fameTopic);
  if (!llmEnabled()) return rotate(fallbacks, ctx.postedToday);

  try {
    const out = await llmComplete(
      `The human wants to become famous for: "${ctx.fameTopic}".` +
        (ctx.vibe ? ` Their vibe: "${ctx.vibe}".` : "") +
        (ctx.extraInstructions ? ` Extra notes: "${ctx.extraInstructions}".` : "") +
        ` We already posted clips titled: ${JSON.stringify(ctx.recentTitles.slice(0, 6))}.` +
        ` Give ONE punchy YouTube search query (3-6 words) to find a fresh, viral, meme-style vertical Short we can remix.` +
        ` Avoid repeating past themes. Reply with ONLY the query text, no quotes.`,
      { maxTokens: 40, temperature: 1.0 }
    );
    const q = out.split("\n")[0].replace(/^["']|["']$/g, "").trim();
    return q || rotate(fallbacks, ctx.postedToday);
  } catch {
    return rotate(fallbacks, ctx.postedToday);
  }
}

export interface CurationResult {
  chosen: ShortCandidate | null;
  reason: string;
}

/** Judge a list of candidates and pick the funniest/most viral one. */
export async function curateBest(
  ctx: AgentContext,
  candidates: ShortCandidate[]
): Promise<CurationResult> {
  const verticalFirst = [...candidates].sort(
    (a, b) => (a.height > a.width ? 0 : 1) - (b.height > b.width ? 0 : 1)
  );
  if (candidates.length === 0) return { chosen: null, reason: "No candidates found." };
  if (!llmEnabled()) {
    return { chosen: verticalFirst[0], reason: fallbackQuip(ctx.fameTopic) };
  }

  try {
    const list = candidates
      .map(
        (c, i) =>
          `${i}. "${c.title}" by ${c.channel || "unknown"} (${c.duration}s, ${c.width}x${c.height})`
      )
      .join("\n");
    const out = await llmComplete(
      `We're making "${ctx.fameTopic}" content. Pick the single best clip to remix into a viral Short.` +
        ` Prefer vertical (taller than wide), short, genuinely funny/meme-able clips.\n${list}\n\n` +
        `Reply with JSON: {"index": <number>, "reason": "<one funny sentence>"}`,
      { maxTokens: 160, temperature: 0.8, json: true }
    );
    const parsed = parseJsonLoose<{ index: number; reason: string }>(out);
    if (parsed && candidates[parsed.index]) {
      return { chosen: candidates[parsed.index], reason: parsed.reason || fallbackQuip(ctx.fameTopic) };
    }
  } catch {
    /* fall through */
  }
  return { chosen: verticalFirst[0], reason: fallbackQuip(ctx.fameTopic) };
}

export interface GeneratedPost {
  caption: string;
  title: string;
  tags: string[];
}

/** Write a funny caption, title, and tags for the chosen clip. */
export async function writePost(ctx: AgentContext, sourceTitle: string): Promise<GeneratedPost> {
  const fb = fallbackCaption(ctx.fameTopic, sourceTitle);
  if (!llmEnabled()) return fb;

  try {
    const out = await llmComplete(
      `Write a viral YouTube Shorts post for someone trying to get famous for "${ctx.fameTopic}".` +
        (ctx.vibe ? ` Vibe: "${ctx.vibe}".` : "") +
        ` The source meme clip is titled "${sourceTitle}". Their face is overlaid as a cameo.` +
        ` Be genuinely funny and a little unhinged. Reply with JSON: ` +
        `{"caption": "<punchy 1-2 line caption with maybe 1 emoji>", "title": "<catchy title under 80 chars>", "tags": ["tag1","tag2","tag3","tag4","tag5"]}`,
      { maxTokens: 240, temperature: 1.0, json: true }
    );
    const parsed = parseJsonLoose<GeneratedPost>(out);
    if (parsed && parsed.caption && parsed.title) {
      return {
        caption: parsed.caption.slice(0, 200),
        title: parsed.title.slice(0, 95),
        tags: Array.isArray(parsed.tags) && parsed.tags.length ? parsed.tags.slice(0, 12) : fb.tags,
      };
    }
  } catch {
    /* fall through */
  }
  return fb;
}

/** A short, funny status quip for the activity feed. */
export async function quip(topic: string, situation: string): Promise<string> {
  if (!llmEnabled()) return fallbackQuip(topic);
  try {
    const out = await llmComplete(
      `In one short, funny sentence (max 16 words, max 1 emoji), narrate this step of making someone famous for "${topic}": ${situation}. No quotes.`,
      { maxTokens: 50, temperature: 1.0 }
    );
    return out.split("\n")[0].trim() || fallbackQuip(topic);
  } catch {
    return fallbackQuip(topic);
  }
}

export interface ChatDecision {
  reply: string;
  changes: Partial<Pick<AppConfig, "postsPerDay" | "fameTopic" | "vibe" | "extraInstructions" | "agentRunning">>;
}

/**
 * Handle a user chat message: produce a funny reply AND optionally a set of
 * config changes the user requested (posts/day, topic, vibe, pause/resume).
 */
export async function chatRespond(
  config: AppConfig,
  history: ChatMessage[],
  userMessage: string
): Promise<ChatDecision> {
  if (!llmEnabled()) {
    const heuristic = heuristicChanges(userMessage);
    return {
      reply: fallbackChatReply(userMessage, describeChanges(heuristic)),
      changes: heuristic,
    };
  }

  try {
    const sys =
      `You are CelebMe, a hilarious AI agent that autonomously makes the user famous on YouTube Shorts. ` +
      `You are chatting in a dashboard. Be funny and concise. ` +
      `You can change settings. Current settings: postsPerDay=${config.postsPerDay}, fameTopic="${config.fameTopic}", vibe="${config.vibe}", agentRunning=${config.agentRunning}. ` +
      `When the user asks to change something, reflect it in "changes". Only include keys that change. ` +
      `agentRunning is 1 for running, 0 for paused. ` +
      `Always reply with JSON: {"reply":"<your funny message>","changes":{...}}`;
    const turns = history.slice(-8).map((m) => ({
      role: (m.role === "agent" ? "assistant" : "user") as "assistant" | "user",
      content: m.content,
    }));
    const out = await llmChat(
      [...turns, { role: "user", content: userMessage }],
      { system: sys, maxTokens: 400, temperature: 0.9, json: true }
    );
    const parsed = parseJsonLoose<ChatDecision>(out);
    if (parsed && parsed.reply) {
      return { reply: parsed.reply, changes: sanitizeChanges(parsed.changes) };
    }
  } catch {
    /* fall through */
  }
  const heuristic = heuristicChanges(userMessage);
  return { reply: fallbackChatReply(userMessage, describeChanges(heuristic)), changes: heuristic };
}

// ---------------- helpers ----------------

function rotate<T>(arr: T[], n: number): T {
  return arr[n % arr.length];
}

function sanitizeChanges(changes: ChatDecision["changes"] | undefined): ChatDecision["changes"] {
  if (!changes || typeof changes !== "object") return {};
  const out: ChatDecision["changes"] = {};
  if (typeof changes.postsPerDay === "number") {
    out.postsPerDay = Math.max(1, Math.min(48, Math.round(changes.postsPerDay)));
  }
  if (typeof changes.fameTopic === "string" && changes.fameTopic.trim()) {
    out.fameTopic = changes.fameTopic.trim().slice(0, 120);
  }
  if (typeof changes.vibe === "string") out.vibe = changes.vibe.trim().slice(0, 200);
  if (typeof changes.extraInstructions === "string") {
    out.extraInstructions = changes.extraInstructions.trim().slice(0, 400);
  }
  if (changes.agentRunning === 0 || changes.agentRunning === 1) {
    out.agentRunning = changes.agentRunning;
  }
  return out;
}

/** No-LLM heuristics so chat still adjusts obvious settings. */
function heuristicChanges(msg: string): ChatDecision["changes"] {
  const out: ChatDecision["changes"] = {};
  const lower = msg.toLowerCase();
  const num = lower.match(/(\d+)\s*(?:posts?|videos?|times?)\s*(?:per|a|\/)\s*day/);
  if (num) out.postsPerDay = Math.max(1, Math.min(48, parseInt(num[1], 10)));
  if (/\b(pause|stop|halt|chill)\b/.test(lower)) out.agentRunning = 0;
  if (/\b(resume|start|go|unpause|continue)\b/.test(lower)) out.agentRunning = 1;
  const famous = lower.match(/famous (?:for|about) ([a-z0-9 ]{3,40})/);
  if (famous) out.fameTopic = famous[1].trim();
  return out;
}

function describeChanges(c: ChatDecision["changes"]): string[] {
  const parts: string[] = [];
  if (c.postsPerDay !== undefined) parts.push(`posts/day → ${c.postsPerDay}`);
  if (c.fameTopic !== undefined) parts.push(`topic → ${c.fameTopic}`);
  if (c.vibe !== undefined) parts.push(`vibe updated`);
  if (c.agentRunning === 0) parts.push("paused");
  if (c.agentRunning === 1) parts.push("resumed");
  return parts;
}
