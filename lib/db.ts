import Database from "better-sqlite3";
import path from "node:path";
import fs from "node:fs";

const DATA_DIR = path.join(process.cwd(), "data");
const DB_PATH = path.join(DATA_DIR, "celebme.db");

let _db: Database.Database | null = null;

export function getDb(): Database.Database {
  if (_db) return _db;
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  const db = new Database(DB_PATH);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  migrate(db);
  _db = db;
  return db;
}

function migrate(db: Database.Database) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS config (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      onboarded INTEGER NOT NULL DEFAULT 0,
      postpeerKey TEXT NOT NULL DEFAULT '',
      facePath TEXT NOT NULL DEFAULT '',
      fameTopic TEXT NOT NULL DEFAULT '',
      vibe TEXT NOT NULL DEFAULT '',
      postsPerDay INTEGER NOT NULL DEFAULT 3,
      agentRunning INTEGER NOT NULL DEFAULT 0,
      extraInstructions TEXT NOT NULL DEFAULT '',
      createdAt TEXT NOT NULL DEFAULT (datetime('now')),
      updatedAt TEXT NOT NULL DEFAULT (datetime('now'))
    );

    INSERT OR IGNORE INTO config (id) VALUES (1);

    CREATE TABLE IF NOT EXISTS accounts (
      id TEXT PRIMARY KEY,
      platform TEXT NOT NULL,
      displayName TEXT NOT NULL DEFAULT '',
      username TEXT NOT NULL DEFAULT '',
      avatarUrl TEXT NOT NULL DEFAULT '',
      connectedAt TEXT NOT NULL DEFAULT (datetime('now')),
      enabled INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS jobs (
      id TEXT PRIMARY KEY,
      status TEXT NOT NULL DEFAULT 'queued',
      sourceQuery TEXT NOT NULL DEFAULT '',
      sourceVideoId TEXT NOT NULL DEFAULT '',
      sourceTitle TEXT NOT NULL DEFAULT '',
      sourceUrl TEXT NOT NULL DEFAULT '',
      sourceChannel TEXT NOT NULL DEFAULT '',
      rawPath TEXT NOT NULL DEFAULT '',
      outputPath TEXT NOT NULL DEFAULT '',
      caption TEXT NOT NULL DEFAULT '',
      title TEXT NOT NULL DEFAULT '',
      tags TEXT NOT NULL DEFAULT '[]',
      accountId TEXT NOT NULL DEFAULT '',
      platform TEXT NOT NULL DEFAULT '',
      postUrl TEXT NOT NULL DEFAULT '',
      postpeerPostId TEXT NOT NULL DEFAULT '',
      error TEXT NOT NULL DEFAULT '',
      createdAt TEXT NOT NULL DEFAULT (datetime('now')),
      updatedAt TEXT NOT NULL DEFAULT (datetime('now')),
      postedAt TEXT
    );

    CREATE TABLE IF NOT EXISTS activity (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      level TEXT NOT NULL DEFAULT 'info',
      message TEXT NOT NULL,
      jobId TEXT,
      createdAt TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS chat (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      role TEXT NOT NULL,
      content TEXT NOT NULL,
      createdAt TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_jobs_status ON jobs(status);
    CREATE INDEX IF NOT EXISTS idx_activity_created ON activity(createdAt DESC);
  `);
}
