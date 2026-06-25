# CelebMe 👻⭐

Your always-on, slightly-unhinged AI fame machine. CelebMe scrapes viral
YouTube Shorts in your niche, stamps your face onto them, and auto-posts to
your social accounts around the clock — so you go viral while you touch grass.

## What it does

1. You connect your **PostPeer** account (one access key).
2. You upload **a photo of your face**.
3. You tell it **what you want to be famous for**.
4. You connect your socials via **PostPeer OAuth** (YouTube, TikTok, IG…).
5. You pick **how many posts per day**.

Then the 24/7 agent takes over: it picks search queries, hunts meme-style
vertical Shorts, downloads them, composites your face on as a cameo + a branded
caption, and publishes them through PostPeer — pacing itself to hit your daily
quota. You can watch everything live on the dashboard and **boss the agent
around in plain English** ("post 6× a day", "make it more unhinged", "pause").

## Requirements

- **Node 18+**
- **ffmpeg** and **yt-dlp** on your PATH (the media pipeline shells out to them)
  - macOS: `brew install ffmpeg yt-dlp`
- A **PostPeer** account + access key (https://www.postpeer.dev)

## Setup

```bash
npm install
cp .env.example .env   # optional — see below
npm run dev            # http://localhost:3000
```

Open http://localhost:3000 and complete onboarding. The agent starts itself the
moment you finish.

## Environment

CelebMe runs fully out of the box with a built-in comedy engine. For richer,
live AI-written captions and chat, drop in a **Together AI (GLM)** key:

```
TOGETHER_API_KEY=...           # enables the live LLM brain
TOGETHER_MODEL=zai-org/GLM-5.2 # optional model override
APP_BASE_URL=http://localhost:3000  # used to serve videos to PostPeer
```

> `APP_BASE_URL` must be a URL PostPeer can reach to fetch the finished video.
> For production, set it to your public domain.

## How it works

- **Next.js (App Router)** app + API routes.
- **better-sqlite3** for local persistence (config, accounts, jobs, activity, chat).
- **yt-dlp** discovers + downloads vertical Shorts (`lib/youtube.ts`).
- **ffmpeg + @napi-rs/canvas** composite the face cameo and caption into a clean
  1080×1920 H.264 Short (`lib/compositor.ts`).
- **PostPeer** publishes the video; vertical clips under 60s post as Shorts
  automatically (`lib/postpeer.ts`).
- A single **durable heartbeat** drives every job through the pipeline and paces
  posting to your daily budget (`lib/agent.ts`); the **LLM brain** makes the
  creative calls (`lib/brain.ts`).

## Notes

- All generated/runtime data lives in `data/` and is git-ignored.
- The agent auto-resumes on restart if it was running before.
```
