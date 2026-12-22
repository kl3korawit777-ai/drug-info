// Next questions to offer under an answer: sections of the same medicine or
// vaccine that this question did not ask about. Fixed templates, no AI call.

const DRUG = [
  { field: "sideEffects", th: "{n} มีผลข้างเคียงอะไรบ้าง", en: "What are the side effects of {n}?" },
  { field: "warnings", th: "ใครห้ามใช้ {n}", en: "Who should not take {n}?" },
  { field: "interactions", th: "{n} ใช้ร่วมกับยาอื่นได้ไหม", en: "Can {n} be taken with other medicines?" },
  { field: "dosage", th: "{n} ใช้อย่างไร", en: "How is {n} usually taken?" },
  { field: "efficacy", th: "{n} ได้ผลดีแค่ไหน", en: "How well does {n} work?" },
  { field: "price", th: "{n} ราคาประมาณเท่าไหร่", en: "How much does {n} cost?" }
];

const VACCINE = [
  { field: "schedule", th: "{n} ต้องฉีดกี่เข็ม", en: "How many doses of the {n}?" },
  { field: "contraindications", th: "ใครไม่ควรฉีด {n}", en: "Who should not get the {n}?" },
  { field: "adverseEvents", th: "ฉีด {n} แล้วมีอาการข้างเคียงอะไรบ้าง", en: "What side effects can the {n} cause?" },
  { field: "ageRange", th: "{n} เหมาะกับใคร", en: "Who is the {n} for?" },
  { field: "efficacy", th: "{n} ป้องกันได้ดีแค่ไหน", en: "How well does the {n} protect?" }
];

// Short display name: "เมตามิโซล (ไดไพโรน)" -> "เมตามิโซล".
function shortName(d, lang) {
  const n = (d.name && (d.name[lang] || d.name.th)) || d.id;
  return n.replace(/\s*\(.*\)\s*$/, "");
}

export function followupsFor(d, usedFields, lang, limit = 3) {
  if (!d) return [];
  const list = d.kind === "vaccine" ? VACCINE : DRUG;
  const used = new Set(usedFields);
  // Asking about side effects already covers safety/warnings for drugs.
  if (used.has("sideEffects")) used.add("adverseEvents");
  let n = shortName(d, lang);
  // "Who should not get the herpes zoster vaccine?" reads better in lower case.
  if (lang === "en" && d.kind === "vaccine") n = n.charAt(0).toLowerCase() + n.slice(1);
  const en = lang === "en";
  return list
    .filter((x) => !used.has(x.field) && d[x.field] != null && d[x.field] !== "")
    .slice(0, limit)
    .map((x) => (en ? x.en : x.th).replace("{n}", n));
}
