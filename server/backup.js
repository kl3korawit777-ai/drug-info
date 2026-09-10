// Snapshot the SQLite database to backups/app-<timestamp>.db and keep the
// newest KEEP copies. Run from cron / a scheduled task:  npm run backup
"use strict";

const path = require("node:path");
const fs = require("node:fs");
const { DatabaseSync } = require("node:sqlite");
const { DB_PATH } = require("./db");

const KEEP = Number(process.env.BACKUP_KEEP) || 14;
const DIR = process.env.BACKUP_DIR || path.join(__dirname, "..", "backups");
fs.mkdirSync(DIR, { recursive: true });

const stamp = new Date().toISOString().replace(/[:.]/g, "-");
const dest = path.join(DIR, "app-" + stamp + ".db");

// VACUUM INTO makes a consistent single-file copy even while WAL is active.
const src = new DatabaseSync(DB_PATH, { readOnly: true });
src.exec("VACUUM INTO '" + dest.replace(/'/g, "''") + "'");
src.close();

const backups = fs
  .readdirSync(DIR)
  .filter((f) => /^app-.*\.db$/.test(f))
  .sort();

while (backups.length > KEEP) {
  const old = backups.shift();
  fs.unlinkSync(path.join(DIR, old));
  console.log("removed old backup:", old);
}

console.log("backup written:", path.relative(process.cwd(), dest));
