import { NextRequest, NextResponse } from "next/server";
import path from "node:path";
import fs from "node:fs";
import crypto from "node:crypto";
import { updateConfig, logActivity } from "@/lib/store";

export const dynamic = "force-dynamic";

const FACE_DIR = path.join(process.cwd(), "data", "face");
const ALLOWED = ["image/jpeg", "image/png", "image/webp"];

export async function POST(req: NextRequest) {
  const form = await req.formData().catch(() => null);
  if (!form) return NextResponse.json({ ok: false, error: "No file" }, { status: 400 });
  const file = form.get("face");
  if (!(file instanceof File)) {
    return NextResponse.json({ ok: false, error: "No face image provided" }, { status: 400 });
  }
  if (!ALLOWED.includes(file.type)) {
    return NextResponse.json(
      { ok: false, error: "Please upload a JPG, PNG, or WEBP image" },
      { status: 400 }
    );
  }
  if (file.size > 12 * 1024 * 1024) {
    return NextResponse.json({ ok: false, error: "Image too large (max 12MB)" }, { status: 400 });
  }

  if (!fs.existsSync(FACE_DIR)) fs.mkdirSync(FACE_DIR, { recursive: true });
  const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
  const fileName = `face_${crypto.randomBytes(6).toString("hex")}.${ext}`;
  const abs = path.join(FACE_DIR, fileName);
  const buf = Buffer.from(await file.arrayBuffer());
  fs.writeFileSync(abs, buf);

  // Store a project-relative path so it survives restarts.
  const rel = path.join("data", "face", fileName);
  updateConfig({ facePath: rel });
  logActivity("success", "📸 Face received. You're about to be plastered everywhere.");

  return NextResponse.json({ ok: true, facePath: rel });
}
