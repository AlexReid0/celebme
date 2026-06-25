// Shared domain types for CelebMe.

export type JobStatus =
  | "queued"
  | "scraping"
  | "downloading"
  | "compositing"
  | "ready"
  | "posting"
  | "posted"
  | "failed";

export type ActivityLevel = "info" | "success" | "warn" | "error" | "agent";

export interface AppConfig {
  // Onboarding completion flag.
  onboarded: number;
  // PostPeer access key (x-access-key header).
  postpeerKey: string;
  // Absolute/relative path to the stored user face image.
  facePath: string;
  // What the user wants to be famous for.
  fameTopic: string;
  // Persona / vibe notes the user gives the agent.
  vibe: string;
  // Posts per day across all connected accounts.
  postsPerDay: number;
  // Whether the 24/7 agent is actively running.
  agentRunning: number;
  // Free-form extra instructions captured from chat.
  extraInstructions: string;
  createdAt: string;
  updatedAt: string;
}

export interface SocialAccount {
  id: string; // PostPeer account id
  platform: string;
  displayName: string;
  username: string;
  avatarUrl: string;
  connectedAt: string;
  enabled: number;
}

export interface VideoJob {
  id: string;
  status: JobStatus;
  // Source meme discovery
  sourceQuery: string;
  sourceVideoId: string;
  sourceTitle: string;
  sourceUrl: string;
  sourceChannel: string;
  // Local pipeline artifacts
  rawPath: string;
  outputPath: string;
  // Output metadata the agent wrote
  caption: string;
  title: string;
  tags: string; // JSON array string
  // Posting
  accountId: string;
  platform: string;
  postUrl: string;
  postpeerPostId: string;
  error: string;
  createdAt: string;
  updatedAt: string;
  postedAt: string | null;
}

export interface ActivityEntry {
  id: number;
  level: ActivityLevel;
  message: string;
  jobId: string | null;
  createdAt: string;
}

export interface ChatMessage {
  id: number;
  role: "user" | "agent";
  content: string;
  createdAt: string;
}
