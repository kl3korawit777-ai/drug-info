// Publish the database to the static data/*.json files that the public
// frontend reads. Called by `npm run export` and by POST /api/admin/export.
"use strict";

const path = require("node:path");
const fs = require("node:fs");
const { categoriesToJSON, drugsToJSON } = require("./serialize");

const DATA_DIR = path.join(__dirname, "..", "data");

function writeJSON(name, value) {
  const file = path.join(DATA_DIR, name);
  const body = JSON.stringify(value, null, 2) + "\n";
  fs.writeFileSync(file, body, "utf8");
  return { file: name, bytes: Buffer.byteLength(body) };
}

// Keep in step with scripts/build-search-index.js.
function buildSearchIndex(drugs) {
  return drugs.map((d) => {
    const brands = new Set(d.brandNames || []);
    (d.products || []).forEach((p) => p.brand && brands.add(p.brand));
    return { id: d.id, th: d.name.th, en: d.name.en, brands: [...brands], synonyms: d.synonyms || [] };
  });
}

function exportToFiles() {
  const categories = categoriesToJSON();
  const drugs = drugsToJSON();
  return {
    at: new Date().toISOString(),
    categories: { count: categories.length, ...writeJSON("categories.json", categories) },
    drugs: { count: drugs.length, ...writeJSON("drugs.json", drugs) },
    searchIndex: writeJSON("search-index.json", buildSearchIndex(drugs))
  };
}

module.exports = { exportToFiles };

// CLI entry point
if (require.main === module) {
  const result = exportToFiles();
  console.log("Exported DB → data/*.json");
  console.log("  categories.json:", result.categories.count, "items,", result.categories.bytes, "bytes");
  console.log("  drugs.json:     ", result.drugs.count, "items,", result.drugs.bytes, "bytes");
}
