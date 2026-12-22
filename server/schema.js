// Single source of truth for the shape of drug / vaccine / category data.
// Used by the admin API (server/routes/admin.js), scripts/validate.js, and
// scripts/build-schema.js (which emits schema/*.schema.json from these).
"use strict";

const { z } = require("zod");

const TEXT_MAX = 20000;

const slug = z.string().regex(/^[a-z0-9][a-z0-9-]*$/, "ใช้ได้เฉพาะ a-z, 0-9 และ -").max(60);
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "รูปแบบวันที่ต้องเป็น YYYY-MM-DD");

// Bilingual text block. Both languages optional so a draft can be half-filled.
const bi = z.object({
  th: z.string().max(TEXT_MAX).optional(),
  en: z.string().max(TEXT_MAX).optional()
});
const biRequired = z.object({
  th: z.string().trim().min(1).max(200),
  en: z.string().trim().min(1).max(200)
});

// Sources must be something a reader can open: no private Google Docs.
const sourceUrl = z
  .union([z.string().url().max(500), z.literal("")])
  .refine((u) => !/docs\.google\.com/i.test(u), {
    message: "ห้ามใช้ Google Docs ส่วนตัวเป็นแหล่งอ้างอิง ให้ใช้งานวิจัยหรือฉลากยาจริง"
  });

const rated = bi.extend({
  score: z.number().min(0).max(5).optional(),
  source: sourceUrl.optional()
});

const interactionItem = z.object({
  with: bi,
  level: z.enum(["good", "ok", "warn"]),
  plain: bi,
  evidence: bi.optional(),
  detail: bi.optional()
});

const interactions = bi.extend({
  list: z.array(interactionItem).optional(),
  note: bi.optional(),
  source: sourceUrl.optional()
});

const reference = z.object({
  cite: z.string().trim().min(1).max(1000),
  url: z.string().url().max(1000).optional()
});

const summaryRow = z.object({
  label: bi,
  text: bi,
  score: z.number().min(0).max(5).optional()
});

const product = z.object({
  brand: z.string().trim().min(1).max(200),
  regNo: z.string().max(60).optional(),
  manufacturer: z.string().max(200).optional(),
  strength: z.string().max(100).optional()
});

const pillAppearance = z.object({
  color: bi.optional(),
  shape: bi.optional(),
  imprint: z.string().max(60).optional()
});

// Fields shared by drugs and vaccines.
const base = {
  id: slug,
  name: biRequired,
  category: z.string().max(60).nullable().optional(),
  photo: z.string().max(300).optional(),
  // Who took the photo and under what licence (for photos from Wikimedia Commons etc.)
  photoCredit: z.object({
    author: z.string().trim().min(1).max(120),
    license: z.string().trim().min(1).max(40),
    licenseUrl: z.string().url().max(300).optional(),
    source: z.string().url().max(400)
  }).optional(),
  structure: z.string().max(300).optional(),
  brandNames: z.array(z.string().trim().min(1).max(100)).max(50).default([]),
  synonyms: z.array(z.string().trim().min(1).max(100)).max(50).optional(),
  products: z.array(product).max(100).optional(),
  status: z.enum(["draft", "reviewed"]).default("draft"),
  reviewedAt: isoDate.optional(),
  summary: bi.optional(),
  summaryTable: z.array(summaryRow).optional(),
  references: z.array(reference).optional(),
  published: z.boolean().optional()
};

function requireReviewDate(obj, ctx) {
  if (obj.status === "reviewed" && !obj.reviewedAt) {
    ctx.addIssue({ code: "custom", path: ["reviewedAt"], message: "สถานะ reviewed ต้องมี reviewedAt" });
  }
}

const drugSchema = z
  .object({
    ...base,
    kind: z.literal("drug").optional(),
    indications: bi.optional(),
    dosage: bi.optional(),
    sideEffects: bi.optional(),
    warnings: bi.optional(),
    properties: bi.optional(),
    efficacy: rated.optional(),
    safety: rated.optional(),
    interactions: interactions.optional(),
    price: z.object({ range: bi.optional(), level: z.number().min(0).max(5).optional() }).optional(),
    pillAppearance: pillAppearance.optional()
  })
  .superRefine(requireReviewDate);

// Vaccines share the drug card's efficacy / safety ratings, plus their own schedule fields.
const vaccineSchema = z
  .object({
    ...base,
    kind: z.literal("vaccine"),
    vaccineType: z.enum(["live", "inactivated", "subunit", "toxoid", "mrna", "viral-vector"]),
    efficacy: rated.optional(),
    safety: rated.optional(),
    schedule: z
      .array(z.object({ dose: z.number().int().min(1), when: bi, note: bi.optional() }))
      .optional(),
    ageRange: bi.optional(),
    contraindications: bi.optional(),
    adverseEvents: bi.optional(),
    inThaiEPI: z.boolean().optional(),
    references: z.array(reference).optional()
  })
  .superRefine(requireReviewDate);

const categorySchema = z.object({
  id: slug,
  name: biRequired,
  color: z.string().max(20).nullable().optional(),
  desc: bi.optional(),
  sort: z.number().int().optional()
});

module.exports = { drugSchema, vaccineSchema, categorySchema };
