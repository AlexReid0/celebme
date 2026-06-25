import { NextRequest } from "next/server";
import path from "node:path";
import fs from "node:fs";

export const dynamic = "force-dynamic";

const OUT_DIR = path.join(process.cwd(), "data", "output");

// Serves processed Short videos so PostPeer can fetch them by public URL.
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ file: string }> }
) {
  const { file } = await params;
  // Prevent path traversal — only allow our generated filenames.
  if (!/^celebme_[a-f0-9]+\.mp4$/.test(file)) {
    return new Response("Not found", { status: 404 });
  }
  const abs = path.join(OUT_DIR, file);
  if (!fs.existsSync(abs)) return new Response("Not found", { status: 404 });

  const stat = fs.statSync(abs);
  const data = fs.readFileSync(abs);
  return new Response(data, {
    status: 200,
    headers: {
      "Content-Type": "video/mp4",
      "Content-Length": String(stat.size),
      "Cache-Control": "public, max-age=86400",
      "Accept-Ranges": "bytes",
    },
  });
}
