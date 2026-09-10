// Turn SQLite rows back into the exact JSON shape the static frontend expects.
// This is the inverse of server/seed.js.
"use strict";

const { db } = require("./db");

function parse(json, fallback) {
  if (json == null) return fallback;
  try {
    return JSON.parse(json);
  } catch {
    return fallback;
  }
}

function categoriesToJSON() {
  const rows = db
    .prepare("SELECT * FROM categories ORDER BY sort, id")
    .all();

  return rows.map((r) => {
    const out = {
      id: r.id,
      name: { th: r.name_th, en: r.name_en }
    };
    if (r.color) out.color = r.color;
    if (r.desc_th || r.desc_en) {
      out.desc = { th: r.desc_th || "", en: r.desc_en || "" };
    }
    return out;
  });
}

function drugsToJSON() {
  const rows = db
    .prepare("SELECT * FROM drugs WHERE published = 1 ORDER BY sort, id")
    .all();

  return rows.map((r) => {
    const content = parse(r.content_json, {});
    const out = {
      id: r.id,
      name: { th: r.name_th, en: r.name_en },
      category: r.category_id
    };
    if (r.photo) out.photo = r.photo;
    if (r.structure) out.structure = r.structure;

    if (content.summary) out.summary = content.summary;
    if (content.summaryTable) out.summaryTable = content.summaryTable;
    if (content.properties) out.properties = content.properties;
    if (content.references) out.references = content.references;
    if (content.indications) out.indications = content.indications;
    if (content.dosage) out.dosage = content.dosage;
    if (content.sideEffects) out.sideEffects = content.sideEffects;
    if (content.warnings) out.warnings = content.warnings;

    const efficacy = parse(r.efficacy_json, null);
    if (efficacy) out.efficacy = efficacy;

    const safety = parse(r.safety_json, null);
    if (safety) out.safety = safety;

    if (r.interactions_th || r.interactions_en || content.interactionList) {
      out.interactions = {
        th: r.interactions_th || "",
        en: r.interactions_en || ""
      };
      if (content.interactionList) out.interactions.list = content.interactionList;
      if (content.interactionNote) out.interactions.note = content.interactionNote;
      if (content.interactionSource) out.interactions.source = content.interactionSource;
    }

    const price = parse(r.price_json, null);
    if (price) out.price = price;

    return out;
  });
}

module.exports = { categoriesToJSON, drugsToJSON };
