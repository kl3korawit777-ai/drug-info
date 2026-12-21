// Emit JSON Schema files from the zod schemas in server/schema.js.
// Usage: npm run build:schema
"use strict";

const path = require("node:path");
const fs = require("node:fs");
const { z } = require("zod");
const { drugSchema, vaccineSchema, categorySchema } = require("../server/schema");

const OUT = path.join(__dirname, "..", "schema");
fs.mkdirSync(OUT, { recursive: true });

for (const [name, schema] of [
  ["drug", drugSchema],
  ["vaccine", vaccineSchema],
  ["category", categorySchema]
]) {
  const json = z.toJSONSchema(schema, { io: "input", unrepresentable: "any" });
  const file = path.join(OUT, `${name}.schema.json`);
  fs.writeFileSync(file, JSON.stringify(json, null, 2) + "\n", "utf8");
  console.log("wrote schema/" + name + ".schema.json");
}
