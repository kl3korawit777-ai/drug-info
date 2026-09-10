// Converts between the API drug/category shape (same as data/*.json entries,
// plus `published`) and SQLite columns. Also holds the zod schemas.
"use strict";

const { z } = require("zod");

const slug = z.string().regex(/^[a-z0-9][a-z0-9-]*$/, "ใช้ได้เฉพาะ a-z, 0-9 และ -").max(60);
const bi = z
  .object({ th: z.string().max(4000).optional(), en: z.string().max(4000).optional() })
  .optional()
  .nullable();
const urlOrEmpty = z.union([z.string().url().max(500), z.literal("")]).optional().nullable();

const drugSchema = z.object({
  id: slug,
  category: z.string().max(60).nullable().optional(),
  name: z.object({ th: z.string().trim().min(1).max(200), en: z.string().trim().min(1).max(200) }),
  photo: z.string().max(300).nullable().optional(),
  structure: z.string().max(300).nullable().optional(),
  indications: bi,
  dosage: bi,
  sideEffects: bi,
  warnings: bi,
  efficacy: z
    .object({
      score: z.number().min(0).max(5).optional(),
      th: z.string().max(9000).optional(),
      en: z.string().max(9000).optional(),
      source: urlOrEmpty
    })
    .nullable()
    .optional(),
  safety: z
    .object({
      score: z.number().min(0).max(5).optional(),
      th: z.string().max(9000).optional(),
      en: z.string().max(9000).optional(),
      source: urlOrEmpty
    })
    .nullable()
    .optional(),
  interactions: bi,
  price: z
    .object({ range: bi, level: z.number().min(0).max(5).optional() })
    .nullable()
    .optional(),
  published: z.boolean().optional()
});

const categorySchema = z.object({
  id: slug,
  name: z.object({ th: z.string().trim().min(1).max(200), en: z.string().trim().min(1).max(200) }),
  color: z.string().max(20).nullable().optional(),
  desc: bi,
  sort: z.number().int().optional()
});

function parse(json, fallback) {
  if (json == null) return fallback;
  try {
    return JSON.parse(json);
  } catch {
    return fallback;
  }
}

function drugRowToApi(r) {
  const content = parse(r.content_json, {});
  return {
    id: r.id,
    category: r.category_id,
    name: { th: r.name_th, en: r.name_en },
    photo: r.photo || "",
    structure: r.structure || "",
    indications: content.indications || { th: "", en: "" },
    dosage: content.dosage || { th: "", en: "" },
    sideEffects: content.sideEffects || { th: "", en: "" },
    warnings: content.warnings || { th: "", en: "" },
    efficacy: parse(r.efficacy_json, null),
    safety: parse(r.safety_json, null),
    interactions: { th: r.interactions_th || "", en: r.interactions_en || "" },
    price: parse(r.price_json, null),
    published: !!r.published,
    sort: r.sort,
    updated_at: r.updated_at
  };
}

// Returns named params for the drugs INSERT/UPDATE statements.
function drugApiToColumns(d, userId) {
  const clean = (b) => (b && (b.th || b.en) ? { th: b.th || "", en: b.en || "" } : null);
  return {
    id: d.id,
    category_id: d.category || null,
    name_th: d.name.th,
    name_en: d.name.en,
    photo: d.photo || null,
    structure: d.structure || null,
    content_json: JSON.stringify({
      indications: clean(d.indications),
      dosage: clean(d.dosage),
      sideEffects: clean(d.sideEffects),
      warnings: clean(d.warnings)
    }),
    efficacy_json: d.efficacy && (d.efficacy.th || d.efficacy.en || d.efficacy.score != null)
      ? JSON.stringify(pruneEmpty(d.efficacy))
      : null,
    safety_json: d.safety && (d.safety.th || d.safety.en || d.safety.score != null)
      ? JSON.stringify(pruneEmpty(d.safety))
      : null,
    price_json: d.price && (d.price.level != null || (d.price.range && (d.price.range.th || d.price.range.en)))
      ? JSON.stringify(pruneEmpty({ range: clean(d.price.range), level: d.price.level }))
      : null,
    interactions_th: d.interactions?.th || null,
    interactions_en: d.interactions?.en || null,
    published: d.published === false ? 0 : 1,
    updated_by: userId || null
  };
}

function pruneEmpty(obj) {
  const out = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v === "" || v == null) continue;
    out[k] = v;
  }
  return out;
}

function categoryRowToApi(r) {
  const out = { id: r.id, name: { th: r.name_th, en: r.name_en }, color: r.color || "", sort: r.sort };
  if (r.desc_th || r.desc_en) out.desc = { th: r.desc_th || "", en: r.desc_en || "" };
  return out;
}

module.exports = {
  drugSchema,
  categorySchema,
  drugRowToApi,
  drugApiToColumns,
  categoryRowToApi
};
