// YouTube Shorts discovery + download via yt-dlp (installed locally).
// We search, filter to short vertical clips, and download the best one.

import { spawn } from "node:child_process";
import path from "node:path";
import fs from "node:fs";

const RAW_DIR = path.join(process.cwd(), "data", "raw");

export interface ShortCandidate {
  id: string;
  title: string;
  url: string;
  channel: string;
  duration: number;
  width: number;
  height: number;
}

function ensureRawDir() {
  if (!fs.existsSync(RAW_DIR)) fs.mkdirSync(RAW_DIR, { recursive: true });
}

/** Run a command, capturing stdout. Rejects on non-zero exit. */
function run(cmd: string, args: string[], timeoutMs = 120_000): Promise<string> {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { stdio: ["ignore", "pipe", "pipe"] });
    let out = "";
    let err = "";
    const timer = setTimeout(() => {
      child.kill("SIGKILL");
      reject(new Error(`${cmd} timed out after ${timeoutMs}ms`));
    }, timeoutMs);
    child.stdout.on("data", (d) => (out += d.toString()));
    child.stderr.on("data", (d) => (err += d.toString()));
    child.on("error", (e) => {
      clearTimeout(timer);
      reject(e);
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      if (code === 0) resolve(out);
      else reject(new Error(`${cmd} exited ${code}: ${err.slice(-500)}`));
    });
  });
}

/**
 * Search YouTube for short, vertical, meme-style clips matching `query`.
 * Returns candidates sorted with vertical clips first.
 */
export async function searchShorts(query: string, limit = 6): Promise<ShortCandidate[]> {
  const searchUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;
  const args = [
    "--dump-json",
    "--no-warnings",
    "--ignore-errors",
    "--playlist-end",
    String(Math.max(limit * 2, 8)),
    "--match-filter",
    "duration < 90 & duration > 3",
    searchUrl,
  ];

  let stdout = "";
  try {
    stdout = await run("yt-dlp", args, 90_000);
  } catch {
    // Fall back to the ytsearch shorthand if the results URL fails.
    stdout = await run(
      "yt-dlp",
      [
        "--dump-json",
        "--no-warnings",
        "--ignore-errors",
        "--match-filter",
        "duration < 90 & duration > 3",
        `ytsearch${Math.max(limit * 2, 8)}:${query} #shorts`,
      ],
      90_000
    );
  }

  const candidates: ShortCandidate[] = [];
  for (const line of stdout.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed.startsWith("{")) continue;
    try {
      const d = JSON.parse(trimmed) as Record<string, unknown>;
      const id = String(d.id ?? "");
      if (!id) continue;
      const width = Number(d.width ?? 0);
      const height = Number(d.height ?? 0);
      candidates.push({
        id,
        title: String(d.title ?? ""),
        url: String(d.webpage_url ?? `https://www.youtube.com/watch?v=${id}`),
        channel: String(d.channel ?? d.uploader ?? ""),
        duration: Number(d.duration ?? 0),
        width,
        height,
      });
    } catch {
      // skip malformed lines
    }
  }

  // Prefer vertical (height > width) shorts; keep order otherwise.
  candidates.sort((a, b) => {
    const av = a.height > a.width ? 0 : 1;
    const bv = b.height > b.width ? 0 : 1;
    return av - bv;
  });

  return candidates.slice(0, limit);
}

/**
 * Download a candidate to data/raw and return the local file path.
 * Caps resolution for fast processing.
 */
export async function downloadShort(candidate: ShortCandidate): Promise<string> {
  ensureRawDir();
  const outTemplate = path.join(RAW_DIR, `${candidate.id}.%(ext)s`);
  const args = [
    "--no-warnings",
    "--no-playlist",
    "-f",
    "mp4/bestvideo[ext=mp4]+bestaudio/best",
    "--merge-output-format",
    "mp4",
    "-o",
    outTemplate,
    candidate.url,
  ];
  await run("yt-dlp", args, 180_000);

  // Find the produced file (extension may vary before merge).
  const direct = path.join(RAW_DIR, `${candidate.id}.mp4`);
  if (fs.existsSync(direct)) return direct;
  const match = fs
    .readdirSync(RAW_DIR)
    .find((f) => f.startsWith(candidate.id + "."));
  if (match) return path.join(RAW_DIR, match);
  throw new Error("Download finished but output file not found");
}
