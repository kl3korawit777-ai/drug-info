// Turn SQLite rows back into the exact JSON shape the static frontend expects.
// This is the inverse of server/seed.js.
"use strict";

const { db } = require("./db");
const { rowToDrugJSON } = require("./drug-model");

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
  return rows.map(rowToDrugJSON);
}

module.exports = { categoriesToJSON, drugsToJSON };
