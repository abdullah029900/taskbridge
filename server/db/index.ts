import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";

/**
 * Connection factory. The database is a single SQLite file (local runtime
 * driver). On Amplify Gen 3 the same data model lives in managed PostgreSQL —
 * see docs/database-schema.md and docs/deployment.md.
 *
 * Keyed by resolved path so tests can open isolated databases via
 * `getDb(tempPath)` while the app uses the default path.
 */
const cache = new Map<string, Database.Database>();

export function resolveDbPath(): string {
  const configured = process.env.DATABASE_PATH;
  if (configured) return path.resolve(configured);
  return path.join(process.cwd(), ".data", "taskbridge.db");
}

export function getDb(explicitPath?: string): Database.Database {
  const file = explicitPath ? path.resolve(explicitPath) : resolveDbPath();
  const existing = cache.get(file);
  if (existing) return existing;

  fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new Database(file);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  db.pragma("busy_timeout = 5000");
  cache.set(file, db);
  return db;
}
