// Converts between the drug JSON shape (same as data/drugs.json entries) and
// SQLite columns. Everything without a column of its own lives in
// content_json, so no field is lost on seed, admin save, or export.
// Schemas live in ./schema.js.
"use strict";

const { drugSchema, vaccineSchema, categorySchema } = require("./schema");

function parse(json, fallback) {
  if (json == null) return fallback;
  try {
    return JSON.parse(json);
  } catch {
    return fallback;
  }
}

// Drop "", null, undefined, {} and [] recursively so stored JSON stays tidy.
function prune(v) {
  if (Array.isArray(v)) {
    const out = v.map(prune).filter((x) => x !== undefined);
    return out.length ? out : undefined;
  }
  if (v && typeof v === "object") {
    const out = {};
    for (const [k, val] of Object.entries(v)) {
      const p = prune(val);
      if (p !== undefined) out[k] = p;
    }
    return Object.keys(out).length ? out : undefined;
  }
  if (v === "" || v == null) return undefined;
  return v;
}

const COLUMN_KEYS = new Set([
  "id", "name", "category", "photo", "structure",
  "efficacy", "safety", "price", "interactions",
  "published", "sort", "updated_at"
]);

// Row → the public JSON shape (what data/drugs.json holds).
function rowToDrugJSON(r) {
  const content = parse(r.content_json, {});
  const { interactionList, interactionNote, interactionSource, ...rest } = content;

  const out = { id: r.id, name: { th: r.name_th, en: r.name_en }, category: r.category_id };
  if (r.photo) out.photo = r.photo;
  if (r.structure) out.structure = r.structure;
  Object.assign(out, rest);

  const efficacy = parse(r.efficacy_json, null);
  if (efficacy) out.efficacy = efficacy;
  const safety = parse(r.safety_json, null);
  if (safety) out.safety = safety;

  if (r.interactions_th || r.interactions_en || interactionList) {
    out.interactions = { th: r.interactions_th || "", en: r.interactions_en || "" };
    if (interactionList) out.interactions.list = interactionList;
    if (interactionNote) out.interactions.note = interactionNote;
    if (interactionSource) out.interactions.source = interactionSource;
  }

  const price = parse(r.price_json, null);
  if (price) out.price = price;
  return out;
}

// Row → admin API shape: public shape plus bookkeeping fields.
function drugRowToApi(r) {
  return {
    ...rowToDrugJSON(r),
    published: !!r.published,
    sort: r.sort,
    updated_at: r.updated_at
  };
}

// Drug JSON → named params for the drugs INSERT/UPDATE statements.
function drugApiToColumns(d, userId) {
  const content = {};
  for (const [k, v] of Object.entries(d)) {
    if (!COLUMN_KEYS.has(k)) content[k] = v;
  }
  const inter = d.interactions || {};
  content.interactionList = inter.list;
  content.interactionNote = inter.note;
  content.interactionSource = inter.source;

  const json = (v) => {
    const p = prune(v);
    return p === undefined ? null : JSON.stringify(p);
  };

  return {
    id: d.id,
    category_id: d.category || null,
    name_th: d.name.th,
    name_en: d.name.en,
    photo: d.photo || null,
    structure: d.structure || null,
    content_json: JSON.stringify(prune(content) || {}),
    efficacy_json: json(d.efficacy),
    safety_json: json(d.safety),
    price_json: json(d.price),
    interactions_th: inter.th || null,
    interactions_en: inter.en || null,
    published: d.published === false ? 0 : 1,
    updated_by: userId || null
  };
}

function categoryRowToApi(r) {
  const out = { id: r.id, name: { th: r.name_th, en: r.name_en }, color: r.color || "", sort: r.sort };
  if (r.desc_th || r.desc_en) out.desc = { th: r.desc_th || "", en: r.desc_en || "" };
  return out;
}

module.exports = {
  drugSchema,
  vaccineSchema,
  categorySchema,
  prune,
  rowToDrugJSON,
  drugRowToApi,
  drugApiToColumns,
  categoryRowToApi
};
