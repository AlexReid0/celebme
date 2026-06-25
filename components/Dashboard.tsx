"use client";

import { useCallback, useEffect, useState } from "react";
import { api, type StatusDTO, type JobDTO, type ActivityDTO } from "@/lib/api";
import { Logo } from "./Logo";
import { PlatformBadge } from "./PlatformBadge";
import { AgentChat } from "./AgentChat";

const STATUS_META: Record<string, { label: string; tone: string }> = {
  queued: { label: "Queued", tone: "bg-snap-smoke text-snap-cloud/70" },
  scraping: { label: "Hunting memes", tone: "bg-blue-500/15 text-blue-300" },
  downloading: { label: "Downloading", tone: "bg-blue-500/15 text-blue-300" },
  compositing: { label: "Adding your face", tone: "bg-purple-500/15 text-purple-300" },
  ready: { label: "Ready to post", tone: "bg-amber-500/15 text-amber-300" },
  posting: { label: "Posting", tone: "bg-amber-500/15 text-amber-300" },
  posted: { label: "Posted", tone: "bg-green-500/15 text-green-300" },
  failed: { label: "Flopped", tone: "bg-red-500/15 text-red-300" },
};

export function Dashboard({ initial }: { initial: StatusDTO }) {
  const [status, setStatus] = useState<StatusDTO>(initial);
  const [toggling, setToggling] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const s = await api.status();
      setStatus(s);
    } catch {
      /* keep last good state */
    }
  }, []);

  // Live-poll the agent state so the dashboard feels alive.
  useEffect(() => {
    const t = setInterval(refresh, 3000);
    return () => clearInterval(t);
  }, [refresh]);

  async function toggleAgent() {
    setToggling(true);
    try {
      await api.agent(status.agentRunning ? "stop" : "start");
      await refresh();
    } finally {
      setToggling(false);
    }
  }

  const { stats, config } = status;
  const running = status.agentRunning;

  return (
    <main className="min-h-screen bg-snap-black">
      {/* Header */}
      <header className="sticky top-0 z-10 border-b border-snap-smoke/60 bg-snap-black/90 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3">
          <Logo size="sm" />
          <div className="flex items-center gap-3">
            <div className="hidden items-center gap-2 sm:flex">
              <span className={`h-2.5 w-2.5 rounded-full ${running ? "animate-pulse bg-green-400" : "bg-snap-smoke"}`} />
              <span className="text-sm font-bold text-snap-cloud/70">
                {running ? "Live & grinding" : "Paused"}
              </span>
            </div>
            <button
              onClick={toggleAgent}
              disabled={toggling}
              className={running ? "snap-btn-ghost" : "snap-btn"}
            >
              {toggling ? "…" : running ? "⏸ Pause agent" : "▶ Resume agent"}
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-4 py-6">
        {/* Fame banner */}
        <div className="snap-card mb-6 overflow-hidden">
          <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/api/face/preview"
                alt="Your face"
                className="h-14 w-14 rounded-full border-2 border-snap-yellow object-cover"
                onError={(e) => (e.currentTarget.style.visibility = "hidden")}
              />
              <div>
                <p className="text-xs font-bold uppercase tracking-wide text-snap-cloud/40">
                  Getting you famous for
                </p>
                <p className="text-xl font-black text-snap-yellow">
                  {config.fameTopic || "…tell me in chat"}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 text-sm">
              <span className="snap-pill bg-snap-black text-snap-cloud/60">
                {config.postsPerDay}× / day
              </span>
              {status.llmLive ? (
                <span className="snap-pill bg-green-500/15 text-green-300">AI brain: live</span>
              ) : (
                <span className="snap-pill bg-snap-black text-snap-cloud/50">AI brain: built-in</span>
              )}
            </div>
          </div>
        </div>

        {/* Stats */}
        <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard label="Posted today" value={stats.postedToday} accent />
          <StatCard label="Posts all-time" value={stats.postedTotal} />
          <StatCard label="In the queue" value={stats.queued} />
          <StatCard label="Connected accounts" value={stats.accounts} />
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          {/* Left: pipeline + posts */}
          <div className="space-y-6 lg:col-span-2">
            <Section title="What I'm doing right now">
              {status.inProgress.length === 0 ? (
                <Empty
                  emoji={running ? "🛠️" : "😴"}
                  text={
                    running
                      ? "Nothing in the oven this second. I post on a schedule — next batch is coming."
                      : "Agent is paused. Hit Resume to get back to making you famous."
                  }
                />
              ) : (
                <div className="space-y-3">
                  {status.inProgress.map((job) => (
                    <PipelineRow key={job.id} job={job} />
                  ))}
                </div>
              )}
            </Section>

            <Section title="Posts that went out" right={`${status.posted.length} total`}>
              {status.posted.length === 0 ? (
                <Empty emoji="🎬" text="No posts yet. Your first viral hit is loading…" />
              ) : (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {status.posted.map((job) => (
                    <PostCard key={job.id} job={job} />
                  ))}
                </div>
              )}
            </Section>
          </div>

          {/* Right: activity feed + chat */}
          <div className="space-y-6">
            <Section title="Live activity">
              <ActivityFeed activity={status.activity} />
            </Section>

            <div className="snap-card h-[520px] overflow-hidden">
              <AgentChat onConfigChange={refresh} />
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}

function StatCard({ label, value, accent }: { label: string; value: number; accent?: boolean }) {
  return (
    <div className={`snap-card p-4 ${accent ? "ring-2 ring-snap-yellow/40" : ""}`}>
      <p className="text-xs font-bold uppercase tracking-wide text-snap-cloud/40">{label}</p>
      <p className={`mt-1 text-3xl font-black ${accent ? "text-snap-yellow" : "text-snap-cloud"}`}>
        {value}
      </p>
    </div>
  );
}

function Section({
  title,
  right,
  children,
}: {
  title: string;
  right?: string;
  children: React.ReactNode;
}) {
  return (
    <section>
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-sm font-black uppercase tracking-wide text-snap-cloud/60">{title}</h2>
        {right && <span className="text-xs font-semibold text-snap-cloud/40">{right}</span>}
      </div>
      {children}
    </section>
  );
}

function Empty({ emoji, text }: { emoji: string; text: string }) {
  return (
    <div className="snap-card flex flex-col items-center gap-2 px-4 py-10 text-center">
      <span className="text-3xl">{emoji}</span>
      <p className="max-w-xs text-sm text-snap-cloud/50">{text}</p>
    </div>
  );
}

function PipelineRow({ job }: { job: JobDTO }) {
  const meta = STATUS_META[job.status] || STATUS_META.queued;
  return (
    <div className="snap-card flex items-center gap-3 p-4">
      <span className="grid h-10 w-10 shrink-0 animate-pulse place-items-center rounded-xl bg-snap-yellow/10 text-lg">
        🎞️
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-bold">
          {job.title || job.sourceTitle || job.sourceQuery || "New viral attempt"}
        </p>
        <p className="truncate text-xs text-snap-cloud/40">
          {job.sourceQuery ? `searching: ${job.sourceQuery}` : "warming up…"}
        </p>
      </div>
      <span className={`snap-pill ${meta.tone}`}>{meta.label}</span>
    </div>
  );
}

function PostCard({ job }: { job: JobDTO }) {
  const failed = job.status === "failed";
  return (
    <div className="snap-card overflow-hidden">
      {job.outputPath && !failed ? (
        <video
          src={`/api/media/${job.outputPath.split("/").pop()}`}
          className="aspect-[9/16] max-h-64 w-full bg-snap-black object-contain"
          controls
          preload="metadata"
          muted
        />
      ) : (
        <div className="grid aspect-[9/16] max-h-64 w-full place-items-center bg-snap-ink text-4xl">
          {failed ? "💀" : "🎬"}
        </div>
      )}
      <div className="p-3">
        <div className="mb-1.5 flex items-center gap-2">
          <PlatformBadge platform={job.platform} size="sm" />
          <p className="min-w-0 flex-1 truncate text-sm font-bold">{job.title || "Untitled banger"}</p>
        </div>
        <p className="line-clamp-2 text-xs text-snap-cloud/50">{job.caption || job.error}</p>
        {job.postUrl && (
          <a
            href={job.postUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-2 inline-block text-xs font-bold text-snap-yellow hover:underline"
          >
            View live post →
          </a>
        )}
      </div>
    </div>
  );
}

function ActivityFeed({ activity }: { activity: ActivityDTO[] }) {
  const dot: Record<string, string> = {
    info: "bg-snap-cloud/40",
    success: "bg-green-400",
    warn: "bg-amber-400",
    error: "bg-red-400",
    agent: "bg-snap-yellow",
  };
  return (
    <div className="snap-card max-h-80 overflow-y-auto p-2">
      {activity.length === 0 ? (
        <p className="px-3 py-8 text-center text-sm text-snap-cloud/40">Nothing logged yet.</p>
      ) : (
        <ul className="divide-y divide-snap-smoke/40">
          {activity.map((a) => (
            <li key={a.id} className="flex gap-3 px-3 py-2.5">
              <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${dot[a.level] || dot.info}`} />
              <div className="min-w-0 flex-1">
                <p className="text-sm leading-snug text-snap-cloud/90">{a.message}</p>
                <p className="mt-0.5 text-[10px] text-snap-cloud/30">{timeAgo(a.createdAt)}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function timeAgo(iso: string): string {
  const then = new Date(iso.includes("Z") || iso.includes("T") ? iso : iso.replace(" ", "T") + "Z").getTime();
  const diff = Date.now() - then;
  if (Number.isNaN(diff)) return "";
  const s = Math.floor(diff / 1000);
  if (s < 60) return `${s}s ago`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}
