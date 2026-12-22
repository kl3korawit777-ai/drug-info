// Pick only the parts of each drug record that the question is about,
// in the reader's language, to keep the prompt small.

const GROUPS = [
  { re: /ร่วม|พร้อมกัน|(กิน|ทาน|ใช้)กับ|คู่กัน|กินคู่|ทานคู่|ใช้คู่|ตีกัน|interact|together|combin|\bmix|\bwith\b/i,
    fields: ["interactions"] },
  { re: /ผลข้างเคียง|อาการข้างเคียง|ข้างเคียง|แพ้|ไม่พึงประสงค์|side ?effect|adverse|allerg|reaction/i,
    fields: ["sideEffects", "adverseEvents", "safety", "warnings"] },
  { re: /ขนาด|กี่เม็ด|กี่มิลลิกรัม|มก\.|มิลลิกรัม|วันละ|กินยังไง|ทานยังไง|ใช้ยังไง|กินอย่างไร|dose|dosage|how much|how many|\bmg\b/i,
    fields: ["dosage", "warnings", "schedule"] },
  { re: /ห้าม|ระวัง|ตั้งครรภ์|ท้อง|ให้นม|เด็ก|ผู้สูงอายุ|คนแก่|โรคไต|โรคตับ|ไต|ตับ|ปลอดภัย|อันตราย|pregnan|breastfeed|child|kid|elderly|kidney|liver|warning|contraindicat|avoid|safe|danger/i,
    fields: ["warnings", "safety", "contraindications", "ageRange"] },
  { re: /ได้ผล|ประสิทธิภาพ|ดีกว่า|ดีไหม|ช่วยได้|effective|efficacy|\bwork|better|best/i,
    fields: ["efficacy", "summaryTable"] },
  { re: /รักษา|ใช้ทำอะไร|แก้อะไร|ข้อบ่งใช้|สรรพคุณ|คืออะไร|ออกฤทธิ์|used for|\btreat|what is|how does|indication/i,
    fields: ["indications", "properties"] },
  { re: /ราคา|แพง|ถูก|บาท|price|cost|cheap|expensive/i, fields: ["price"] },
  { re: /ฉีด|เข็ม|กี่ครั้ง|กระตุ้น|schedule|booster|shot/i, fields: ["schedule", "ageRange"] },
  { re: /ใครควร|อายุ|who should|\bage\b|eligible/i, fields: ["ageRange", "indications"] }
];

const DEFAULT_FIELDS = ["summaryTable"];

// Section ids used for links: drug.html?id=<id>#sec-<section>
export function sectionIdOf(field) {
  return field === "summaryTable" ? "summary" : field;
}

export function fieldsFor(question, drugCount = 1) {
  const out = ["summary"];
  for (const g of GROUPS) if (g.re.test(question)) out.push(...g.fields);
  if (drugCount >= 2) out.push("interactions");
  if (out.length === 1) out.push(...DEFAULT_FIELDS);
  return [...new Set(out)];
}

// {th, en} -> the chosen language; drop links and image paths.
export function pickLang(value, lang) {
  if (Array.isArray(value)) return value.map((v) => pickLang(v, lang));
  if (value && typeof value === "object") {
    if (typeof value.th === "string" || typeof value.en === "string") {
      const rest = Object.keys(value).filter((k) => k !== "th" && k !== "en");
      const text = value[lang] || value.th || value.en || "";
      if (!rest.length) return text;
      const o = { text };
      for (const k of rest) if (!/^(source|url|photo|image)$/.test(k)) o[k] = pickLang(value[k], lang);
      return o;
    }
    const o = {};
    for (const [k, v] of Object.entries(value)) {
      if (/^(source|url|photo|image|structure|figures)$/.test(k)) continue;
      o[k] = pickLang(v, lang);
    }
    return o;
  }
  return value;
}

export function buildContext(drugs, question, lang) {
  const fields = fieldsFor(question, drugs.length);
  const parts = [];
  for (const d of drugs) {
    const name = pickLang(d.name, lang);
    const status = d.status === "reviewed" ? "reviewed" : "draft";
    const secs = [];
    for (const f of fields) {
      if (d[f] == null || d[f] === "") continue;
      const body = pickLang(d[f], lang);
      if (body === "" || (Array.isArray(body) && !body.length)) continue;
      secs.push(`<section id="${sectionIdOf(f)}">${typeof body === "string" ? body : JSON.stringify(body)}</section>`);
    }
    // Brand names, so "Shingrix" or "Sara" is recognised as this record.
    const brands = (d.brandNames || []).slice(0, 6).join(", ");
    parts.push(`<drug id="${d.id}" name="${name}" kind="${d.kind || "drug"}" status="${status}"${brands ? ` brands="${brands.replace(/"/g, "")}"` : ""}>\n${secs.join("\n")}\n</drug>`);
  }
  return { text: parts.join("\n"), fields };
}
