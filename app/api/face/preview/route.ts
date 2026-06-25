import path from "node:path";
import fs from "node:fs";
import { getConfig } from "@/lib/store";

export const dynamic = "force-dynamic";

// Serves the current user's face image for preview in the UI.
export async function GET() {
  const cfg = getConfig();
  if (!cfg.facePath) return new Response("No face", { status: 404 });
  const abs = path.join(process.cwd(), cfg.facePath);
  if (!fs.existsSync(abs)) return new Response("No face", { status: 404 });
  const data = fs.readFileSync(abs);
  const ext = path.extname(abs).toLowerCase();
  const type = ext === ".png" ? "image/png" : ext === ".webp" ? "image/webp" : "image/jpeg";
  return new Response(data, {
    status: 200,
    headers: { "Content-Type": type, "Cache-Control": "no-store" },
  });
}
