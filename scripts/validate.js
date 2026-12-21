// Check data/*.json against server/schema.js. Exits 1 if anything fails.
// Usage: npm run validate
"use strict";

const path = require("node:path");
const fs = require("node:fs");
const { drugSchema, vaccineSchema, categorySchema } = require("../server/schema");

const DATA_DIR = path.join(__dirname, "..", "data");
const read = (name) => JSON.parse(fs.readFileSync(path.join(DATA_DIR, name), "utf8"));

const errors = [];
const report = (where, msg) => errors.push(`${where}: ${msg}`);

function check(schema, item, where) {
  const r = schema.safeParse(item);
  if (r.success) return;
  for (const issue of r.error.issues) {
    report(where + (issue.path.length ? " → " + issue.path.join(".") : ""), issue.message);
  }
}

const categories = read("categories.json");
const drugs = read("drugs.json");

const catIds = new Set();
categories.forEach((c, i) => {
  check(categorySchema, c, `categories[${i}] ${c.id || "?"}`);
  if (catIds.has(c.id)) report(`category ${c.id}`, "id ซ้ำ");
  catIds.add(c.id);
});

const drugIds = new Set();
drugs.forEach((d, i) => {
  const where = `drugs[${i}] ${d.id || "?"}`;
  check(d.kind === "vaccine" ? vaccineSchema : drugSchema, d, where);
  if (drugIds.has(d.id)) report(where, "id ซ้ำ");
  drugIds.add(d.id);
  if (d.category && !catIds.has(d.category)) report(where, `ไม่มีหมวด "${d.category}" ใน categories.json`);
  if (!d.status) report(where, "ไม่มีฟิลด์ status (draft/reviewed)");
});

if (errors.length) {
  console.error(`ไม่ผ่าน ${errors.length} จุด:`);
  errors.forEach((e) => console.error("  - " + e));
  process.exit(1);
}

const drafts = drugs.filter((d) => d.status !== "reviewed").length;
console.log(`ผ่าน: ยา ${drugs.length} ตัว (draft ${drafts}, reviewed ${drugs.length - drafts}), หมวด ${categories.length}`);
