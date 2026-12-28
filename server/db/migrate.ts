import fs from "node:fs";
import path from "node:path";
import { getDb, resolveDbPath } from "./index";

/**
 * Minimal migration runner. Schema version is stored in PRAGMA user_version.
 * Fresh databases get the full baseline schema; later migrations can be added
 * as numbered .sql files in server/db/migrations.
 *
 * The PostgreSQL deployment (Amplify Gen 3) uses migrations/0001_taskbridge_init.sql
 * instead — see docs/deployment.md.
 */
export function runMigrations(dbPath?: string): number {
  const db = getDb(dbPath);
  let version = Number(db.pragma("user_version", { simple: true }));
  const dir = path.join(__dirname, "migrations");
  let applied = 0;

  if (version < 1) {
    const baseline = fs.readFileSync(path.join(__dirname, "schema.sql"), "utf8");
    db.exec(baseline);
    version = 1;
    applied++;
  }

  if (fs.existsSync(dir)) {
    const files = fs
      .readdirSync(dir)
      .filter((f) => /^\d{4}_.*\.sql$/.test(f))
      .sort();
    for (const file of files) {
      const fileVersion = Number(file.slice(0, 4));
      if (fileVersion <= version) continue;
      db.exec(fs.readFileSync(path.join(dir, file), "utf8"));
      version = fileVersion;
      applied++;
    }
  }

  db.pragma(`user_version = ${version}`);
  return applied;
}

// Allow direct execution: `npm run db:migrate`
if (process.argv[1] && process.argv[1].endsWith("migrate.ts")) {
  const applied = runMigrations();
  console.log(`TaskBridge migrations applied: ${applied}. DB at ${resolveDbPath()}`);
}
