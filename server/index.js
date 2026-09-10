// Express app — serves the static frontend AND the /api/* backend from one origin.
// Phases: 1 static+health · 2 DB→JSON export · 3 auth · 4 admin CRUD ·
//         5 uploads · 6 favorites/notes · 7 hardening.
"use strict";

const path = require("node:path");
const express = require("express");
const { db, DB_PATH } = require("./db");
const { sessionMiddleware, requireRole, requireAuth } = require("./auth");
const { helmetMw, csrf, authLimiter, apiLimiter } = require("./security");
const accountRoutes = require("./routes/account");
const libraryRoutes = require("./routes/library");
const adminRoutes = require("./routes/admin");

const ROOT = path.join(__dirname, "..");
const PORT = Number(process.env.PORT) || 8000;

const app = express();
app.disable("x-powered-by");
app.set("trust proxy", 1); // behind a host proxy (Render/Railway/Fly) → correct req.ip / secure cookie

app.use(helmetMw);
app.use(express.json({ limit: "1mb" }));
app.use(csrf);
app.use(sessionMiddleware);

// ─── API ────────────────────────────────────────────────────────
app.get("/api/health", (_req, res) => {
  const drugs = db.prepare("SELECT COUNT(*) n FROM drugs").get().n;
  res.json({ ok: true, db: path.basename(DB_PATH), drugs, ts: Date.now() });
});

app.use("/api", apiLimiter);
app.use("/api/auth", authLimiter, accountRoutes);
app.use("/api/account", requireAuth, libraryRoutes);
app.use("/api/admin", requireRole("editor"), adminRoutes);

// ─── Block server-side files before static kicks in ─────────────
const BLOCKED = [/^\/server(\/|$)/, /^\/scripts(\/|$)/, /^\/node_modules(\/|$)/, /^\/package(-lock)?\.json$/, /\.db(-.*)?$/];
app.use((req, res, next) => {
  if (BLOCKED.some((re) => re.test(req.path))) return res.status(404).end();
  next();
});

// ─── Static frontend (index.html, css, js, data/*.json, images) ──
app.use(
  express.static(ROOT, {
    dotfiles: "ignore",
    extensions: ["html"],
    setHeaders(res, filePath) {
      if (filePath.endsWith(".json")) res.setHeader("Cache-Control", "no-cache");
    }
  })
);

app.use((_req, res) => res.status(404).send("404 Not Found"));

// ─── Error handler — never leak stack traces ───────────────────
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, _next) => {
  console.error(err && err.stack ? err.stack : err);
  if (res.headersSent) return;
  res.status(err.status || 500).json({ error: "server_error" });
});

app.listen(PORT, () => {
  console.log("Drug Info server → http://localhost:" + PORT);
  console.log("  health: http://localhost:" + PORT + "/api/health");
});
