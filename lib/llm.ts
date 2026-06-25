// LLM brain for CelebMe — Together AI (GLM), OpenAI-compatible chat API.
// This is the decision-maker the agent loop calls into: it judges memes,
// picks search queries, writes captions, and chats with the user.
//
// Set TOGETHER_API_KEY to enable. When absent, deterministic fallbacks keep
// the whole agent running so nothing ever blocks on the model.

const TOGETHER_URL = "https://api.together.xyz/v1/chat/completions";
const MODEL = process.env.TOGETHER_MODEL || "zai-org/GLM-5.2";

export function llmEnabled(): boolean {
  return Boolean(process.env.TOGETHER_API_KEY);
}

export interface ChatTurn {
  role: "system" | "user" | "assistant";
  content: string;
}

interface LlmOptions {
  system?: string;
  maxTokens?: number;
  temperature?: number;
  // GLM has thinking on by default; we strip <think> blocks from the output.
  json?: boolean;
}

const PERSONA =
  "You are CelebMe, an unhinged but lovable AI hype-man whose entire job is making a random human go viral on YouTube Shorts. You are relentlessly funny, a little chaotic, meme-brained, and decisive. Keep replies punchy and never corporate.";

/** Core call into Together's chat completions. Returns plain text. */
export async function llmChat(messages: ChatTurn[], opts: LlmOptions = {}): Promise<string> {
  const key = process.env.TOGETHER_API_KEY;
  if (!key) throw new Error("TOGETHER_API_KEY not set");

  const sys = opts.system ?? PERSONA;
  const fullMessages: ChatTurn[] = [{ role: "system", content: sys }, ...messages];

  const res = await fetch(TOGETHER_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: MODEL,
      messages: fullMessages,
      max_tokens: opts.maxTokens ?? 600,
      temperature: opts.temperature ?? 0.9,
      ...(opts.json ? { response_format: { type: "json_object" } } : {}),
    }),
  });

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`Together ${res.status}: ${body.slice(0, 300)}`);
  }

  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const raw = data.choices?.[0]?.message?.content ?? "";
  return stripThinking(raw).trim();
}

/** Convenience single-prompt helper. */
export async function llmComplete(prompt: string, opts: LlmOptions = {}): Promise<string> {
  return llmChat([{ role: "user", content: prompt }], opts);
}

/** Try the LLM; on any failure run the fallback. Reports whether it was live. */
export async function llmOrFallback(
  prompt: string,
  fallback: () => string,
  opts: LlmOptions = {}
): Promise<{ text: string; live: boolean }> {
  if (!llmEnabled()) return { text: fallback(), live: false };
  try {
    const text = await llmComplete(prompt, opts);
    return { text: text || fallback(), live: true };
  } catch {
    return { text: fallback(), live: false };
  }
}

/** Parse a JSON object out of model output, tolerating prose/fencing. */
export function parseJsonLoose<T>(text: string): T | null {
  const cleaned = text.replace(/```json/gi, "").replace(/```/g, "").trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start === -1 || end === -1 || end < start) return null;
  try {
    return JSON.parse(cleaned.slice(start, end + 1)) as T;
  } catch {
    return null;
  }
}

// GLM emits reasoning; remove any <think>...</think> blocks defensively.
function stripThinking(text: string): string {
  return text.replace(/<think>[\s\S]*?<\/think>/gi, "").replace(/<\/?think>/gi, "");
}

// ---------------- Built-in comedy fallback engine ----------------

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

const HYPE_OPENERS = [
  "Cooking up greatness",
  "Manifesting your fame",
  "Bribing the algorithm",
  "Greasing the meme machine",
  "Summoning viral energy",
  "Loading main-character mode",
];

/** Funny one-liner for an activity log line about a topic. */
export function fallbackQuip(topic: string): string {
  const t = topic || "going viral";
  return pick([
    `${pick(HYPE_OPENERS)} for "${t}"... the internet isn't ready. 🫡`,
    `Found a meme so cursed it might actually work for "${t}".`,
    `Stitching your face onto chaos. This is what fame smells like.`,
    `If this doesn't go viral I'm filing a complaint with the algorithm.`,
    `Your face + this meme = unsolicited stardom. You're welcome.`,
    `Brewing pure brainrot in service of "${t}". Science!`,
  ]);
}

/** Funny caption + title + tags for a posted video, no LLM required. */
export function fallbackCaption(
  topic: string,
  _sourceTitle: string
): { caption: string; title: string; tags: string[] } {
  const t = topic || "fame";
  const caption = pick([
    `POV: you became famous for ${t} and didn't even mean to 💀`,
    `they said I couldn't go viral for ${t}. they were wrong. mostly.`,
    `dropping my villain origin story re: ${t} 🫠 #fyp`,
    `this is either genius or a cry for help (it's ${t}) 😭`,
    `me, an intellectual, contributing to ${t} discourse:`,
  ]);
  const title = pick([
    `I Tried To Get Famous For ${cap(t)} (it worked??)`,
    `${cap(t)} but make it unhinged`,
    `The ${cap(t)} Video They Don't Want You To See`,
    `POV: ${cap(t)} Took Over My Personality`,
  ]);
  const baseTags = ["fyp", "viral", "shorts", "meme", "comedy"];
  const topicTag = t.toLowerCase().replace(/[^a-z0-9]+/g, "").slice(0, 20);
  const tags = topicTag ? [topicTag, ...baseTags] : baseTags;
  return { caption, title, tags };
}

/** Friendly, funny chat reply fallback when no key is configured. */
export function fallbackChatReply(_userMessage: string, applied: string[]): string {
  const ack = applied.length ? `Done — I tweaked: ${applied.join(", ")}. ` : `Heard you loud and clear. `;
  return (
    ack +
    pick([
      "Back to the meme mines I go. ⛏️",
      "The algorithm trembles. 😈",
      "I live to make you famous (and slightly embarrassed).",
      "Consider it handled, champ.",
      "Cranking the chaos dial accordingly. 🎛️",
    ])
  );
}

/** Fallback set of search queries derived from a topic. */
export function fallbackQueries(topic: string): string[] {
  const t = (topic || "funny").trim();
  return [
    `${t} meme shorts`,
    `${t} funny moments shorts`,
    `${t} viral shorts`,
    `${t} fails compilation shorts`,
  ];
}

function cap(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
