// Admin CRUD for drugs + categories, and the DB→JSON publish endpoint.
// The whole router is mounted behind requireRole('editor') in index.js.
"use strict";

const express = require("express");
const { db } = require("../db");
const { exportToFiles } = require("../export");
const { upload } = require("../upload");
const multer = require("multer");
const {
  drugSchema,
  categorySchema,
  drugRowToApi,
  drugApiToColumns,
  categoryRowToApi
} = require("../drug-model");

const router = express.Router();

function audit(userId, entity, entityId, action, diff) {
  db.prepare(
    "INSERT INTO audit_log (user_id, entity, entity_id, action, diff_json) VALUES (?, ?, ?, ?, ?)"
  ).run(userId, entity, entityId, action, diff ? JSON.stringify(diff) : null);
}

function badInput(res, err) {
  return res.status(400).json({ error: "invalid_input", issues: err.issues });
}

// ─── Publish ────────────────────────────────────────────────────
router.post("/export", (req, res) => {
  try {
    const result = exportToFiles();
    audit(req.user.id, "export", null, "run", result);
    res.json({ ok: true, ...result });
  } catch (err) {
    res.status(500).json({ error: "export_failed", message: String((err && err.message) || err) });
  }
});

// ─── Image upload ───────────────────────────────────────────────
router.post("/uploads", (req, res) => {
  upload.single("file")(req, res, (err) => {
    if (err instanceof multer.MulterError) {
      const code = err.code === "LIMIT_FILE_SIZE" ? "file_too_large" : "upload_error";
      return res.status(400).json({ error: code });
    }
    if (err) return res.status(500).json({ error: "upload_failed" });
    if (!req.file) return res.status(400).json({ error: "no_file_or_bad_type" });

    const rel = "images/" + req.file.filename;
    audit(req.user.id, "upload", rel, "create", { size: req.file.size, mime: req.file.mimetype });
    res.status(201).json({ path: rel, size: req.file.size });
  });
});

// ─── Categories ─────────────────────────────────────────────────
router.get("/categories", (_req, res) => {
  const rows = db.prepare("SELECT * FROM categories ORDER BY sort, id").all();
  res.json({ categories: rows.map(categoryRowToApi) });
});

router.post("/categories", (req, res) => {
  const parsed = categorySchema.safeParse(req.body);
  if (!parsed.success) return badInput(res, parsed.error);
  const c = parsed.data;
  if (db.prepare("SELECT 1 FROM categories WHERE id = ?").get(c.id)) {
    return res.status(409).json({ error: "id_taken" });
  }
  const maxSort = db.prepare("SELECT COALESCE(MAX(sort), -1) + 1 n FROM categories").get().n;
  db.prepare(
    "INSERT INTO categories (id, name_th, name_en, color, desc_th, desc_en, sort) VALUES (?, ?, ?, ?, ?, ?, ?)"
  ).run(c.id, c.name.th, c.name.en, c.color || null, c.desc?.th || null, c.desc?.en || null, c.sort ?? maxSort);
  audit(req.user.id, "category", c.id, "create", c);
  res.status(201).json({ category: c });
});

router.put("/categories/:id", (req, res) => {
  const parsed = categorySchema.safeParse({ ...req.body, id: req.params.id });
  if (!parsed.success) return badInput(res, parsed.error);
  const c = parsed.data;
  const exists = db.prepare("SELECT 1 FROM categories WHERE id = ?").get(c.id);
  if (!exists) return res.status(404).json({ error: "not_found" });
  db.prepare(
    "UPDATE categories SET name_th=?, name_en=?, color=?, desc_th=?, desc_en=?, sort=COALESCE(?, sort) WHERE id=?"
  ).run(c.name.th, c.name.en, c.color || null, c.desc?.th || null, c.desc?.en || null, c.sort ?? null, c.id);
  audit(req.user.id, "category", c.id, "update", c);
  res.json({ category: c });
});

router.delete("/categories/:id", (req, res) => {
  const inUse = db.prepare("SELECT COUNT(*) n FROM drugs WHERE category_id = ?").get(req.params.id).n;
  if (inUse > 0) return res.status(409).json({ error: "category_in_use", drugs: inUse });
  const info = db.prepare("DELETE FROM categories WHERE id = ?").run(req.params.id);
  if (!info.changes) return res.status(404).json({ error: "not_found" });
  audit(req.user.id, "category", req.params.id, "delete", null);
  res.json({ ok: true });
});

// ─── Drugs ──────────────────────────────────────────────────────
router.get("/drugs", (_req, res) => {
  const rows = db.prepare("SELECT * FROM drugs ORDER BY sort, id").all();
  res.json({ drugs: rows.map(drugRowToApi) });
});

router.get("/drugs/:id", (req, res) => {
  const row = db.prepare("SELECT * FROM drugs WHERE id = ?").get(req.params.id);
  if (!row) return res.status(404).json({ error: "not_found" });
  res.json({ drug: drugRowToApi(row) });
});

router.post("/drugs", (req, res) => {
  const parsed = drugSchema.safeParse(req.body);
  if (!parsed.success) return badInput(res, parsed.error);
  const d = parsed.data;
  if (db.prepare("SELECT 1 FROM drugs WHERE id = ?").get(d.id)) {
    return res.status(409).json({ error: "id_taken" });
  }
  if (d.category && !db.prepare("SELECT 1 FROM categories WHERE id = ?").get(d.category)) {
    return res.status(400).json({ error: "unknown_category" });
  }
  const col = drugApiToColumns(d, req.user.id);
  const maxSort = db.prepare("SELECT COALESCE(MAX(sort), -1) + 1 n FROM drugs").get().n;
  db.prepare(
    `INSERT INTO drugs
      (id, category_id, name_th, name_en, photo, structure, content_json,
       efficacy_json, safety_json, price_json, interactions_th, interactions_en,
       published, sort, updated_by)
     VALUES
      (:id, :category_id, :name_th, :name_en, :photo, :structure, :content_json,
       :efficacy_json, :safety_json, :price_json, :interactions_th, :interactions_en,
       :published, ${maxSort}, :updated_by)`
  ).run(col);
  audit(req.user.id, "drug", d.id, "create", d);
  res.status(201).json({ drug: drugRowToApi(db.prepare("SELECT * FROM drugs WHERE id = ?").get(d.id)) });
});

router.put("/drugs/:id", (req, res) => {
  const parsed = drugSchema.safeParse({ ...req.body, id: req.params.id });
  if (!parsed.success) return badInput(res, parsed.error);
  const d = parsed.data;
  if (!db.prepare("SELECT 1 FROM drugs WHERE id = ?").get(d.id)) {
    return res.status(404).json({ error: "not_found" });
  }
  if (d.category && !db.prepare("SELECT 1 FROM categories WHERE id = ?").get(d.category)) {
    return res.status(400).json({ error: "unknown_category" });
  }
  const col = drugApiToColumns(d, req.user.id);
  db.prepare(
    `UPDATE drugs SET
       category_id=:category_id, name_th=:name_th, name_en=:name_en,
       photo=:photo, structure=:structure, content_json=:content_json,
       efficacy_json=:efficacy_json, safety_json=:safety_json, price_json=:price_json,
       interactions_th=:interactions_th, interactions_en=:interactions_en,
       published=:published, updated_by=:updated_by, updated_at=datetime('now')
     WHERE id=:id`
  ).run(col);
  audit(req.user.id, "drug", d.id, "update", d);
  res.json({ drug: drugRowToApi(db.prepare("SELECT * FROM drugs WHERE id = ?").get(d.id)) });
});

router.delete("/drugs/:id", (req, res) => {
  const info = db.prepare("DELETE FROM drugs WHERE id = ?").run(req.params.id);
  if (!info.changes) return res.status(404).json({ error: "not_found" });
  audit(req.user.id, "drug", req.params.id, "delete", null);
  res.json({ ok: true });
});

module.exports = router;
