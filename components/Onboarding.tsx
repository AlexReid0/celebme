"use client";

import { useEffect, useRef, useState } from "react";
import { api, type AccountDTO } from "@/lib/api";
import { Logo } from "./Logo";
import { PlatformBadge } from "./PlatformBadge";

type Step = 0 | 1 | 2 | 3 | 4;

const STEP_LABELS = ["Connect PostPeer", "Your face", "Your fame", "Your accounts", "Cadence"];

export function Onboarding({ onDone }: { onDone: () => void }) {
  const [step, setStep] = useState<Step>(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // form state
  const [postpeerKey, setPostpeerKey] = useState("");
  const [keyVerified, setKeyVerified] = useState(false);
  const [facePreview, setFacePreview] = useState<string | null>(null);
  const [faceUploaded, setFaceUploaded] = useState(false);
  const [fameTopic, setFameTopic] = useState("");
  const [vibe, setVibe] = useState("");
  const [postsPerDay, setPostsPerDay] = useState(3);
  const [accounts, setAccounts] = useState<AccountDTO[]>([]);
  const fileRef = useRef<HTMLInputElement>(null);

  function clearError() {
    setError(null);
  }

  async function verifyKey() {
    if (!postpeerKey.trim()) {
      setError("Paste your PostPeer access key to continue.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await api.onboard({ postpeerKey: postpeerKey.trim() });
      setKeyVerified(true);
      setStep(1);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Key verification failed");
    } finally {
      setBusy(false);
    }
  }

  async function handleFace(file: File) {
    setBusy(true);
    setError(null);
    try {
      await api.uploadFace(file);
      setFacePreview(URL.createObjectURL(file));
      setFaceUploaded(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setBusy(false);
    }
  }

  async function saveFame() {
    if (!fameTopic.trim()) {
      setError("Tell the agent what you want to be famous for.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await api.onboard({ fameTopic: fameTopic.trim(), vibe: vibe.trim() });
      await refreshAccounts();
      setStep(3);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Save failed");
    } finally {
      setBusy(false);
    }
  }

  async function refreshAccounts() {
    try {
      const res = await api.accounts();
      setAccounts(res.accounts);
    } catch {
      /* ignore — account sync is best-effort */
    }
  }

  async function connect(platform: string) {
    setBusy(true);
    setError(null);
    try {
      const { url } = await api.connect(platform);
      window.open(url, "_blank", "noopener,noreferrer");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not start connection");
    } finally {
      setBusy(false);
    }
  }

  async function launch() {
    setBusy(true);
    setError(null);
    try {
      await api.onboard({ postsPerDay, complete: true });
      onDone();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Launch failed");
      setBusy(false);
    }
  }

  // Poll for newly connected accounts while on the accounts step.
  useEffect(() => {
    if (step !== 3) return;
    const t = setInterval(refreshAccounts, 4000);
    return () => clearInterval(t);
  }, [step]);

  return (
    <main className="min-h-screen bg-snap-black px-4 py-8">
      <div className="mx-auto max-w-xl">
        <div className="mb-8 flex items-center justify-between">
          <Logo />
          <span className="snap-pill bg-snap-ink text-snap-cloud/60">
            Step {step + 1} / 5
          </span>
        </div>

        <Stepper step={step} />

        <div className="snap-card mt-6 p-6 sm:p-8">
          {error && (
            <div
              role="alert"
              className="mb-5 rounded-2xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm font-semibold text-red-300"
            >
              {error}
            </div>
          )}

          {/* STEP 0 — PostPeer key */}
          {step === 0 && (
            <section>
              <h1 className="text-2xl font-black">Plug in PostPeer 🔌</h1>
              <p className="mt-2 text-snap-cloud/60">
                CelebMe posts through your PostPeer account. Paste your access key and we&apos;ll verify it.
              </p>
              <label htmlFor="ppkey" className="mt-6 block text-sm font-bold text-snap-cloud/80">
                PostPeer access key
              </label>
              <input
                id="ppkey"
                type="password"
                autoComplete="off"
                className="snap-input mt-2 font-mono"
                placeholder="pp_live_..."
                value={postpeerKey}
                onChange={(e) => {
                  setPostpeerKey(e.target.value);
                  clearError();
                }}
                onKeyDown={(e) => e.key === "Enter" && verifyKey()}
              />
              <p className="mt-2 text-xs text-snap-cloud/40">
                Find it in your PostPeer dashboard → Access Keys. It&apos;s sent only to PostPeer.
              </p>
              <button onClick={verifyKey} disabled={busy} className="snap-btn mt-6 w-full">
                {busy ? "Verifying…" : "Verify & continue"}
              </button>
            </section>
          )}

          {/* STEP 1 — Face */}
          {step === 1 && (
            <section>
              <h1 className="text-2xl font-black">Show me that face 📸</h1>
              <p className="mt-2 text-snap-cloud/60">
                Upload a clear photo of your face. I&apos;ll stamp it onto every meme like a celebrity cameo.
              </p>

              <div className="mt-6 flex flex-col items-center gap-4">
                <div className="grid h-40 w-40 place-items-center overflow-hidden rounded-full border-4 border-snap-yellow bg-snap-ink">
                  {facePreview ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={facePreview} alt="Your uploaded face" className="h-full w-full object-cover" />
                  ) : (
                    <span className="text-5xl">🫥</span>
                  )}
                </div>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleFace(f);
                  }}
                />
                <button onClick={() => fileRef.current?.click()} disabled={busy} className="snap-btn-ghost">
                  {busy ? "Uploading…" : faceUploaded ? "Choose a different photo" : "Upload photo"}
                </button>
              </div>

              <div className="mt-8 flex gap-3">
                <button onClick={() => setStep(0)} className="snap-btn-ghost flex-1">
                  Back
                </button>
                <button
                  onClick={() => setStep(2)}
                  disabled={!faceUploaded}
                  className="snap-btn flex-1"
                >
                  Continue
                </button>
              </div>
            </section>
          )}

          {/* STEP 2 — Fame topic */}
          {step === 2 && (
            <section>
              <h1 className="text-2xl font-black">What&apos;s your claim to fame? ⭐</h1>
              <p className="mt-2 text-snap-cloud/60">
                Tell me the niche you want to blow up in. I&apos;ll hunt viral memes around it.
              </p>
              <label htmlFor="fame" className="mt-6 block text-sm font-bold text-snap-cloud/80">
                I want to be famous for…
              </label>
              <input
                id="fame"
                className="snap-input mt-2"
                placeholder="e.g. gym fails, cat memes, cooking disasters"
                value={fameTopic}
                onChange={(e) => {
                  setFameTopic(e.target.value);
                  clearError();
                }}
              />
              <label htmlFor="vibe" className="mt-5 block text-sm font-bold text-snap-cloud/80">
                Vibe / tone <span className="font-normal text-snap-cloud/40">(optional)</span>
              </label>
              <textarea
                id="vibe"
                className="snap-input mt-2 min-h-[88px] resize-y"
                placeholder="Chaotic, deadpan, wholesome, unhinged… your call."
                value={vibe}
                onChange={(e) => setVibe(e.target.value)}
              />
              <div className="mt-8 flex gap-3">
                <button onClick={() => setStep(1)} className="snap-btn-ghost flex-1">
                  Back
                </button>
                <button onClick={saveFame} disabled={busy} className="snap-btn flex-1">
                  {busy ? "Saving…" : "Continue"}
                </button>
              </div>
            </section>
          )}

          {/* STEP 3 — Connect accounts */}
          {step === 3 && (
            <section>
              <h1 className="text-2xl font-black">Connect your stage 🎤</h1>
              <p className="mt-2 text-snap-cloud/60">
                Connect at least one account via PostPeer&apos;s secure OAuth. I&apos;ll post your fame there.
              </p>

              <div className="mt-5 flex flex-wrap gap-2">
                {["youtube", "youtube_shorts", "tiktok", "instagram"].map((p) => (
                  <button key={p} onClick={() => connect(p)} disabled={busy} className="snap-btn-ghost text-sm">
                    + Connect {prettyPlatform(p)}
                  </button>
                ))}
              </div>

              <div className="mt-6 space-y-2">
                {accounts.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-snap-smoke px-4 py-8 text-center text-sm text-snap-cloud/50">
                    No accounts yet. Click a button above — a PostPeer auth tab will open.
                    <br />
                    They show up here automatically once connected.
                  </div>
                ) : (
                  accounts.map((a) => (
                    <div key={a.id} className="flex items-center gap-3 rounded-2xl bg-snap-black px-4 py-3">
                      <PlatformBadge platform={a.platform} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-bold">{a.displayName || prettyPlatform(a.platform)}</p>
                        {a.username && <p className="truncate text-xs text-snap-cloud/50">@{a.username}</p>}
                      </div>
                      <span className="snap-pill bg-green-500/15 text-green-300">connected</span>
                    </div>
                  ))
                )}
              </div>

              <div className="mt-8 flex gap-3">
                <button onClick={() => setStep(2)} className="snap-btn-ghost flex-1">
                  Back
                </button>
                <button onClick={() => setStep(4)} disabled={accounts.length === 0} className="snap-btn flex-1">
                  Continue
                </button>
              </div>
            </section>
          )}

          {/* STEP 4 — Cadence + launch */}
          {step === 4 && (
            <section>
              <h1 className="text-2xl font-black">How hard do we go? 🔥</h1>
              <p className="mt-2 text-snap-cloud/60">
                Pick how many videos I post per day across your accounts. You can change this anytime by chatting with me.
              </p>

              <div className="mt-6 rounded-2xl bg-snap-black p-5">
                <div className="flex items-end justify-between">
                  <span className="text-sm font-bold text-snap-cloud/70">Posts per day</span>
                  <span className="text-4xl font-black text-snap-yellow">{postsPerDay}</span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={24}
                  value={postsPerDay}
                  onChange={(e) => setPostsPerDay(Number(e.target.value))}
                  className="mt-4 w-full accent-snap-yellow"
                  aria-label="Posts per day"
                />
                <div className="mt-1 flex justify-between text-xs text-snap-cloud/40">
                  <span>1 (chill)</span>
                  <span>24 (menace)</span>
                </div>
              </div>

              <div className="mt-8 flex gap-3">
                <button onClick={() => setStep(3)} className="snap-btn-ghost flex-1">
                  Back
                </button>
                <button onClick={launch} disabled={busy} className="snap-btn flex-1 text-base">
                  {busy ? "Launching…" : "🚀 Launch CelebMe"}
                </button>
              </div>
            </section>
          )}
        </div>

        <p className="mt-6 text-center text-xs text-snap-cloud/30">
          CelebMe runs autonomously 24/7 once launched. Touch grass while you go viral.
        </p>
      </div>
    </main>
  );
}

function Stepper({ step }: { step: number }) {
  return (
    <div className="flex items-center gap-1.5">
      {STEP_LABELS.map((label, i) => (
        <div key={label} className="flex-1">
          <div
            className={`h-1.5 rounded-full transition-colors ${
              i <= step ? "bg-snap-yellow" : "bg-snap-smoke"
            }`}
          />
          <span
            className={`mt-1.5 hidden text-[10px] font-bold sm:block ${
              i <= step ? "text-snap-cloud/80" : "text-snap-cloud/30"
            }`}
          >
            {label}
          </span>
        </div>
      ))}
    </div>
  );
}

function prettyPlatform(p: string): string {
  const map: Record<string, string> = {
    youtube: "YouTube",
    youtube_shorts: "YT Shorts",
    tiktok: "TikTok",
    instagram: "Instagram",
    twitter: "X",
    facebook: "Facebook",
  };
  return map[p] || p;
}
