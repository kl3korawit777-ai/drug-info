// Member account features: favorite drugs + a private note per drug.
// Mounted at /api/account behind requireAuth in index.js.
"use strict";

const express = require("express");
const { z } = require("zod");
const { db } = require("../db");

const router = express.Router();

function drugExists(id) {
  return !!db.prepare("SELECT 1 FROM drugs WHERE id = ?").get(id);
}

// ─── Favorites ──────────────────────────────────────────────────
router.get("/favorites", (req, res) => {
  const rows = db
    .prepare("SELECT drug_id FROM favorites WHERE user_id = ? ORDER BY rowid")
    .all(req.user.id);
  res.json({ favorites: rows.map((r) => r.drug_id) });
});

router.put("/favorites/:id", (req, res) => {
  if (!drugExists(req.params.id)) return res.status(404).json({ error: "not_found" });
  db.prepare(
    "INSERT OR IGNORE INTO favorites (user_id, drug_id) VALUES (?, ?)"
  ).run(req.user.id, req.params.id);
  res.json({ ok: true, favorite: true });
});

router.delete("/favorites/:id", (req, res) => {
  db.prepare("DELETE FROM favorites WHERE user_id = ? AND drug_id = ?").run(
    req.user.id,
    req.params.id
  );
  res.json({ ok: true, favorite: false });
});

// ─── Notes ──────────────────────────────────────────────────────
router.get("/notes", (req, res) => {
  const rows = db
    .prepare("SELECT drug_id, body, updated_at FROM notes WHERE user_id = ?")
    .all(req.user.id);
  const notes = {};
  rows.forEach((r) => (notes[r.drug_id] = { body: r.body, updated_at: r.updated_at }));
  res.json({ notes });
});

router.get("/notes/:id", (req, res) => {
  const row = db
    .prepare("SELECT body, updated_at FROM notes WHERE user_id = ? AND drug_id = ?")
    .get(req.user.id, req.params.id);
  res.json({ body: row ? row.body : "", updated_at: row ? row.updated_at : null });
});

router.put("/notes/:id", (req, res) => {
  const parsed = z.object({ body: z.string().max(5000) }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "invalid_input" });
  if (!drugExists(req.params.id)) return res.status(404).json({ error: "not_found" });

  const body = parsed.data.body.trim();
  if (!body) {
    db.prepare("DELETE FROM notes WHERE user_id = ? AND drug_id = ?").run(
      req.user.id,
      req.params.id
    );
    return res.json({ ok: true, body: "" });
  }

  db.prepare(
    `INSERT INTO notes (user_id, drug_id, body, updated_at)
     VALUES (?, ?, ?, datetime('now'))
     ON CONFLICT(user_id, drug_id)
       DO UPDATE SET body = excluded.body, updated_at = datetime('now')`
  ).run(req.user.id, req.params.id, body);

  res.json({ ok: true, body });
});

module.exports = router;
