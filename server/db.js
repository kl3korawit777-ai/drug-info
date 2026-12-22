// SQLite connection + schema. Uses the built-in node:sqlite (Node >= 22.5),
// so there is no native module to compile.
"use strict";

const path = require("node:path");
const fs = require("node:fs");
const { DatabaseSync } = require("node:sqlite");

const DB_PATH =
  process.env.DB_PATH || path.join(__dirname, "..", "data", "app.db");

fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });

const db = new DatabaseSync(DB_PATH);
db.exec("PRAGMA journal_mode = WAL;");
db.exec("PRAGMA foreign_keys = ON;");

db.exec(`
  CREATE TABLE IF NOT EXISTS categories (
    id       TEXT PRIMARY KEY,
    name_th  TEXT NOT NULL,
    name_en  TEXT NOT NULL,
    color    TEXT,
    desc_th  TEXT,
    desc_en  TEXT,
    sort     INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS drugs (
    id              TEXT PRIMARY KEY,
    category_id     TEXT REFERENCES categories(id),
    name_th         TEXT NOT NULL,
    name_en         TEXT NOT NULL,
    photo           TEXT,
    structure       TEXT,
    content_json    TEXT NOT NULL DEFAULT '{}',
    efficacy_json   TEXT,
    safety_json     TEXT,
    price_json      TEXT,
    interactions_th TEXT,
    interactions_en TEXT,
    published       INTEGER NOT NULL DEFAULT 1,
    sort            INTEGER NOT NULL DEFAULT 0,
    updated_by      INTEGER,
    updated_at      TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS users (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    email         TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    role          TEXT NOT NULL DEFAULT 'member',
    created_at    TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS sessions (
    sid        TEXT PRIMARY KEY,
    user_id    INTEGER REFERENCES users(id) ON DELETE CASCADE,
    data       TEXT,
    expires_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS favorites (
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    drug_id TEXT NOT NULL REFERENCES drugs(id) ON DELETE CASCADE,
    PRIMARY KEY (user_id, drug_id)
  );

  CREATE TABLE IF NOT EXISTS notes (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    drug_id    TEXT NOT NULL REFERENCES drugs(id) ON DELETE CASCADE,
    body       TEXT NOT NULL DEFAULT '',
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    UNIQUE (user_id, drug_id)
  );

  CREATE TABLE IF NOT EXISTS audit_log (
    id        INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id   INTEGER,
    entity    TEXT NOT NULL,
    entity_id TEXT,
    action    TEXT NOT NULL,
    diff_json TEXT,
    at        TEXT NOT NULL DEFAULT (datetime('now'))
  );
`);

// Sign in with Google: the account's Google id ("sub"). Added after the
// first release, so older databases get the column here.
if (!db.prepare("PRAGMA table_info(users)").all().some((c) => c.name === "google_sub")) {
  db.exec("ALTER TABLE users ADD COLUMN google_sub TEXT");
}
db.exec("CREATE UNIQUE INDEX IF NOT EXISTS users_google_sub ON users(google_sub)");

module.exports = { db, DB_PATH };
