// Build data/search-index.json: the small file the search box and (later)
// the AI chat use to find a drug by Thai, English, brand name or synonym.
// Usage: npm run build:index
"use strict";

const path = require("node:path");
const fs = require("node:fs");

const DATA_DIR = path.join(__dirname, "..", "data");
const drugs = JSON.parse(fs.readFileSync(path.join(DATA_DIR, "drugs.json"), "utf8"));

const index = drugs.map((d) => {
  const brands = new Set(d.brandNames || []);
  (d.products || []).forEach((p) => p.brand && brands.add(p.brand));
  return {
    id: d.id,
    th: d.name.th,
    en: d.name.en,
    brands: [...brands],
    synonyms: d.synonyms || []
  };
});

const body = JSON.stringify(index, null, 2) + "\n";
fs.writeFileSync(path.join(DATA_DIR, "search-index.json"), body, "utf8");
console.log(`wrote data/search-index.json (${index.length} items, ${Buffer.byteLength(body)} bytes)`);
