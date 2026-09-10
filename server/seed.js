// Phase 1 seed: import the current data/*.json files into SQLite.
// Idempotent — safe to run repeatedly (upserts by id).
"use strict";

const path = require("node:path");
const fs = require("node:fs");
const { db, DB_PATH } = require("./db");

const DATA_DIR = path.join(__dirname, "..", "data");

function readJSON(name) {
  return JSON.parse(fs.readFileSync(path.join(DATA_DIR, name), "utf8"));
}

const categories = readJSON("categories.json");
const drugs = readJSON("drugs.json");

const upsertCategory = db.prepare(`
  INSERT INTO categories (id, name_th, name_en, color, desc_th, desc_en, sort)
  VALUES (:id, :name_th, :name_en, :color, :desc_th, :desc_en, :sort)
  ON CONFLICT(id) DO UPDATE SET
    name_th = excluded.name_th,
    name_en = excluded.name_en,
    color   = excluded.color,
    desc_th = excluded.desc_th,
    desc_en = excluded.desc_en,
    sort    = excluded.sort
`);

const upsertDrug = db.prepare(`
  INSERT INTO drugs (
    id, category_id, name_th, name_en, photo, structure,
    content_json, efficacy_json, safety_json, price_json,
    interactions_th, interactions_en, published, sort
  ) VALUES (
    :id, :category_id, :name_th, :name_en, :photo, :structure,
    :content_json, :efficacy_json, :safety_json, :price_json,
    :interactions_th, :interactions_en, :published, :sort
  )
  ON CONFLICT(id) DO UPDATE SET
    category_id     = excluded.category_id,
    name_th         = excluded.name_th,
    name_en         = excluded.name_en,
    photo           = excluded.photo,
    structure       = excluded.structure,
    content_json    = excluded.content_json,
    efficacy_json   = excluded.efficacy_json,
    safety_json     = excluded.safety_json,
    price_json      = excluded.price_json,
    interactions_th = excluded.interactions_th,
    interactions_en = excluded.interactions_en,
    published       = excluded.published,
    sort            = excluded.sort,
    updated_at      = datetime('now')
`);

function seed() {
  categories.forEach((c, i) => {
    upsertCategory.run({
      id: c.id,
      name_th: c.name?.th ?? c.id,
      name_en: c.name?.en ?? c.id,
      color: c.color ?? null,
      desc_th: c.desc?.th ?? c.description?.th ?? null,
      desc_en: c.desc?.en ?? c.description?.en ?? null,
      sort: i
    });
  });

  drugs.forEach((d, i) => {
    upsertDrug.run({
      id: d.id,
      category_id: d.category ?? null,
      name_th: d.name?.th ?? d.id,
      name_en: d.name?.en ?? d.id,
      photo: d.photo ?? null,
      structure: d.structure ?? null,
      content_json: JSON.stringify({
        indications: d.indications ?? null,
        dosage: d.dosage ?? null,
        sideEffects: d.sideEffects ?? null,
        warnings: d.warnings ?? null
      }),
      efficacy_json: d.efficacy ? JSON.stringify(d.efficacy) : null,
      safety_json: d.safety ? JSON.stringify(d.safety) : null,
      price_json: d.price ? JSON.stringify(d.price) : null,
      interactions_th: d.interactions?.th ?? null,
      interactions_en: d.interactions?.en ?? null,
      published: 1,
      sort: i
    });
  });
}

db.exec("BEGIN");
try {
  seed();
  db.exec("COMMIT");
} catch (err) {
  db.exec("ROLLBACK");
  throw err;
}

const counts = {
  categories: db.prepare("SELECT COUNT(*) n FROM categories").get().n,
  drugs: db.prepare("SELECT COUNT(*) n FROM drugs").get().n
};

console.log("Seeded " + DB_PATH);
console.log("  categories:", counts.categories);
console.log("  drugs:     ", counts.drugs);
