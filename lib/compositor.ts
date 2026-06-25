// Face compositing pipeline. Produces a vertical 9:16 Short (<=58s) with the
// user's face overlaid as a circular cameo + a branded caption banner.
//
// Text is rendered to PNG via @napi-rs/canvas (prebuilt, no native build),
// because this machine's ffmpeg has no drawtext/libfreetype. Image overlays
// are composited with ffmpeg's overlay filter, which is always available.

import { spawn } from "node:child_process";
import path from "node:path";
import fs from "node:fs";
import crypto from "node:crypto";
import { createCanvas, type SKRSContext2D } from "@napi-rs/canvas";

const OUT_DIR = path.join(process.cwd(), "data", "output");
const TMP_DIR = path.join(process.cwd(), "data", "tmp");

const W = 1080;
const H = 1920;

function ensureDirs() {
  for (const d of [OUT_DIR, TMP_DIR]) {
    if (!fs.existsSync(d)) fs.mkdirSync(d, { recursive: true });
  }
}

function run(cmd: string, args: string[], timeoutMs = 180_000): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { stdio: ["ignore", "pipe", "pipe"] });
    let err = "";
    const timer = setTimeout(() => {
      child.kill("SIGKILL");
      reject(new Error(`${cmd} timed out`));
    }, timeoutMs);
    child.stderr.on("data", (d) => (err += d.toString()));
    child.on("error", (e) => {
      clearTimeout(timer);
      reject(e);
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      if (code === 0) resolve();
      else reject(new Error(`${cmd} exited ${code}: ${err.slice(-600)}`));
    });
  });
}

/** Circular face badge PNG (with yellow ring) from the user's photo. */
async function makeFaceBadge(facePath: string): Promise<string> {
  ensureDirs();
  const size = 240;
  const ring = 8;
  const badgePath = path.join(TMP_DIR, `badge_${crypto.randomBytes(4).toString("hex")}.png`);

  // Use ffmpeg to produce a clean square crop of the face first (handles any
  // input format/orientation), then mask to a circle with canvas.
  const squarePath = path.join(TMP_DIR, `sq_${crypto.randomBytes(4).toString("hex")}.png`);
  await run("ffmpeg", [
    "-y",
    "-i",
    facePath,
    "-vf",
    `scale=${size}:${size}:force_original_aspect_ratio=increase,crop=${size}:${size}`,
    "-frames:v",
    "1",
    "-update",
    "1",
    squarePath,
  ]);

  const { loadImage } = await import("@napi-rs/canvas");
  const img = await loadImage(fs.readFileSync(squarePath));
  const canvas = createCanvas(size, size);
  const ctx = canvas.getContext("2d");

  // Circular clip for the photo.
  ctx.save();
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size / 2 - ring, 0, Math.PI * 2);
  ctx.closePath();
  ctx.clip();
  ctx.drawImage(img, 0, 0, size, size);
  ctx.restore();

  // Yellow ring.
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size / 2 - ring / 2, 0, Math.PI * 2);
  ctx.lineWidth = ring;
  ctx.strokeStyle = "#FFFC00";
  ctx.stroke();

  fs.writeFileSync(badgePath, canvas.toBuffer("image/png"));
  fs.existsSync(squarePath) && fs.unlinkSync(squarePath);
  return badgePath;
}

/** Render the lower caption banner + top wordmark as a full-frame overlay PNG. */
function makeOverlayPng(caption: string): string {
  ensureDirs();
  const overlayPath = path.join(TMP_DIR, `ov_${crypto.randomBytes(4).toString("hex")}.png`);
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext("2d");

  // Top-left wordmark with subtle pill background.
  ctx.font = "bold 44px Arial";
  const mark = "CelebMe";
  const markW = ctx.measureText(mark).width;
  roundRect(ctx, 36, 56, markW + 48, 70, 16);
  ctx.fillStyle = "rgba(10,10,10,0.55)";
  ctx.fill();
  ctx.fillStyle = "#FFFC00";
  ctx.fillText(mark, 60, 104);

  // Bottom caption banner.
  const lines = wrapText(ctx, caption, "bold 52px Arial", W - 120);
  const lineH = 64;
  const bannerH = lines.length * lineH + 64;
  const bannerY = H - bannerH - 150;
  ctx.fillStyle = "rgba(10,10,10,0.6)";
  roundRect(ctx, 40, bannerY, W - 80, bannerH, 28);
  ctx.fill();

  ctx.font = "bold 52px Arial";
  ctx.fillStyle = "#FFFFFF";
  ctx.textAlign = "center";
  lines.forEach((line, i) => {
    ctx.fillText(line, W / 2, bannerY + 56 + i * lineH);
  });

  fs.writeFileSync(overlayPath, canvas.toBuffer("image/png"));
  return overlayPath;
}

export interface CompositeOptions {
  rawVideoPath: string;
  facePath: string;
  caption: string;
}

/** Produce the final vertical Short. Returns the output file path. */
export async function composite(opts: CompositeOptions): Promise<string> {
  ensureDirs();
  const badge = await makeFaceBadge(opts.facePath);
  const overlay = makeOverlayPng(opts.caption.slice(0, 140));
  const outPath = path.join(OUT_DIR, `celebme_${crypto.randomBytes(6).toString("hex")}.mp4`);

  // Inputs: [0] meme video, [1] face badge, [2] full-frame text overlay.
  const filter =
    `[0:v]scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},setsar=1[bg];` +
    `[bg][2:v]overlay=0:0[withtext];` +
    `[withtext][1:v]overlay=W-w-40:150[final]`;

  const args = [
    "-y",
    "-t",
    "58",
    "-i",
    opts.rawVideoPath,
    "-i",
    badge,
    "-i",
    overlay,
    "-filter_complex",
    filter,
    "-map",
    "[final]",
    "-map",
    "0:a?",
    "-c:v",
    "libx264",
    "-preset",
    "veryfast",
    "-crf",
    "23",
    "-pix_fmt",
    "yuv420p",
    "-c:a",
    "aac",
    "-b:a",
    "128k",
    "-movflags",
    "+faststart",
    "-shortest",
    outPath,
  ];

  try {
    await run("ffmpeg", args);
  } finally {
    fs.existsSync(badge) && fs.unlinkSync(badge);
    fs.existsSync(overlay) && fs.unlinkSync(overlay);
  }

  if (!fs.existsSync(outPath)) throw new Error("Compositing produced no output");
  return outPath;
}

// ---------------- canvas helpers ----------------

function roundRect(ctx: SKRSContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function wrapText(ctx: SKRSContext2D, text: string, font: string, maxWidth: number): string[] {
  ctx.font = font;
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const test = current ? current + " " + word : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines.slice(0, 4);
}
