import { NextResponse } from "next/server";
import { ensureAgentBoot } from "@/lib/bootstrap";
import {
  getConfig,
  listAccounts,
  listJobs,
  listActivity,
  listPostedJobs,
  countPostedToday,
  countJobsByStatus,
} from "@/lib/store";
import { isRunning } from "@/lib/agent";
import { llmEnabled } from "@/lib/llm";

export const dynamic = "force-dynamic";

export async function GET() {
  ensureAgentBoot();
  const cfg = getConfig();
  const accounts = listAccounts();
  const jobs = listJobs(40);
  const activity = listActivity(60);
  const posted = listPostedJobs(40);

  const inProgress = jobs.filter((j) =>
    ["queued", "scraping", "downloading", "compositing", "ready", "posting"].includes(j.status)
  );

  const stats = {
    postedToday: countPostedToday(),
    postedTotal: posted.length,
    queued: countJobsByStatus("queued") + inProgress.length,
    failed: countJobsByStatus("failed"),
    accounts: accounts.length,
    postsPerDay: cfg.postsPerDay,
  };

  return NextResponse.json({
    config: {
      onboarded: cfg.onboarded,
      fameTopic: cfg.fameTopic,
      vibe: cfg.vibe,
      postsPerDay: cfg.postsPerDay,
      agentRunning: cfg.agentRunning,
      hasFace: Boolean(cfg.facePath),
      hasKey: Boolean(cfg.postpeerKey),
      extraInstructions: cfg.extraInstructions,
    },
    agentRunning: isRunning(),
    llmLive: llmEnabled(),
    accounts,
    jobs,
    inProgress,
    posted,
    activity,
    stats,
  });
}
