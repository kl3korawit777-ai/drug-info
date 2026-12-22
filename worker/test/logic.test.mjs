import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { findDrugs } from "../src/retrieve.js";
import { fieldsFor, buildContext } from "../src/sections.js";
import { isEmergency } from "../src/safety.js";

const index = JSON.parse(readFileSync(new URL("../../data/search-index.json", import.meta.url)));
const drugs = JSON.parse(readFileSync(new URL("../../data/drugs.json", import.meta.url)));

test("finds drugs by Thai short names and brands", () => {
  assert.deepEqual(findDrugs("พารากินกับไอบูได้ไหม", index).sort(), ["ibuprofen", "paracetamol"]);
  assert.deepEqual(findDrugs("Sara กับ Ponstan", index).sort(), ["mefenamic-acid", "paracetamol"]);
  assert.deepEqual(findDrugs("วัคซีนมะเร็งปากมดลูกฉีดกี่เข็ม", index), ["hpv-vaccine"]);
});

test("tolerates misspelled Latin names", () => {
  assert.deepEqual(findDrugs("augmentim side effects", index), ["amoxicillin-clavulanate"]);
  assert.deepEqual(findDrugs("can I take ibuprofin", index), ["ibuprofen"]);
});

test("prefers the longer combined name over its part", () => {
  assert.deepEqual(findDrugs("Amoxicillin/Clavulanate dose", index), ["amoxicillin-clavulanate"]);
});

test("short codes only match whole words", () => {
  assert.deepEqual(findDrugs("is asa safe", index), ["aspirin"]);
  assert.deepEqual(findDrugs("kasama hello", index), []);
});

test("current page drug comes first, max 3", () => {
  const ids = findDrugs("กินกับพารา ไอบู ไดโคลฟีแนค เซเลค็อกซิบ ได้ไหม", index, "aspirin");
  assert.equal(ids[0], "aspirin");
  assert.equal(ids.length, 3);
  assert.deepEqual(findDrugs("ใช้กับยาอื่นได้ไหม", index, "aspirin"), ["aspirin"]);
});

test("unknown drug returns nothing", () => {
  assert.deepEqual(findDrugs("ยาลดความดันตัวไหนดี", index), []);
});

test("section picking", () => {
  assert.ok(fieldsFor("พารากินกับไอบูได้ไหม").includes("interactions"));
  assert.ok(fieldsFor("พารา ไอบู", 2).includes("interactions"));
  assert.ok(fieldsFor("วันละกี่เม็ด").includes("dosage"));
  assert.ok(fieldsFor("ฉีดกี่เข็ม").includes("schedule"));
  assert.deepEqual(fieldsFor("hello"), ["summary", "summaryTable"]);
  const { text } = buildContext([drugs.find((d) => d.id === "ibuprofen")], "กินกับพาราได้ไหม", "th");
  assert.match(text, /<section id="interactions">/);
  assert.doesNotMatch(text, /https?:\/\//);
  assert.doesNotMatch(text, /"en"/);
});

test("emergency screen", () => {
  for (const q of ["กินพาราไป 20 เม็ด", "ลูกกินยาหมดแผง", "I took 12 pills", "อยากตาย", "overdose on ibuprofen"]) {
    assert.ok(isEmergency(q), q);
  }
  for (const q of ["กินพาราวันละ 2 เม็ดได้ไหม", "ไปหาหมอดีไหม", "ibuprofen 400 mg dose", "กินครั้งละ 1-2 เม็ด"]) {
    assert.ok(!isEmergency(q), q);
  }
});

test("name in parentheses is searchable on its own", () => {
  assert.deepEqual(findDrugs("เมตามิโซลซื้อที่ไหนได้", index), ["metamizole"]);
  assert.deepEqual(findDrugs("ไดไพโรนคืออะไร", index), ["metamizole"]);
});

import { smallTalk } from "../src/smalltalk.js";

test("small talk gets a fixed reply, real questions do not", () => {
  assert.equal(smallTalk("สวัสดีครับ", "th").intent, "hello");
  assert.equal(smallTalk("hi", "en").intent, "hello");
  assert.equal(smallTalk("ขอบคุณมากค่ะ", "th").intent, "thanks");
  assert.equal(smallTalk("Panta เป็นใคร", "th").intent, "who");
  assert.equal(smallTalk("ถามอะไรได้บ้าง", "th").intent, "help");
  assert.equal(smallTalk("what can you do?", "en").intent, "help");
  assert.equal(smallTalk("บายจ้า", "th").intent, "bye");
  assert.equal(smallTalk("ปวดหัวกินยาอะไรดี", "th"), null);
  assert.equal(smallTalk("this is a much longer message that says hi somewhere in the middle of it", "en"), null);
  assert.equal(smallTalk("ship it", "en"), null);
  assert.equal(smallTalk("ควย", "th").intent, "rude");
  assert.equal(smallTalk("มึงตอบได้ไหม", "th").intent, "rude");
});

import { followupsFor } from "../src/followups.js";

test("follow-up questions skip what was just asked", () => {
  const drugs = JSON.parse(readFileSync(new URL("../../data/drugs.json", import.meta.url)));
  const ibu = drugs.find((d) => d.id === "ibuprofen");
  const f = followupsFor(ibu, fieldsFor("ไอบูมีผลข้างเคียงอะไร"), "th");
  assert.equal(f.length, 3);
  assert.ok(!f.some((q) => q.includes("ผลข้างเคียง")));
  const zoster = drugs.find((d) => d.id === "herpes-zoster-vaccine");
  const v = followupsFor(zoster, fieldsFor("วัคซีนงูสวัดฉีดกี่เข็ม"), "th");
  assert.ok(v.length >= 2 && !v.some((q) => q.includes("กี่เข็ม")));
  const meta = followupsFor(drugs.find((d) => d.id === "metamizole"), ["summary"], "en");
  assert.ok(meta[0].includes("Metamizole") && !meta[0].includes("("));
});

import { parseNext } from "../src/index.js";

test("next questions from the model are cleaned up", () => {
  const n = parseNext(" ไอบูโพรเฟนกินตอนท้องว่างได้ไหม | [[ibuprofen#dosage]] ใครห้ามกินไอบูโพรเฟน | ไอบูโพรเฟนกินตอนท้องว่างได้ไหม | **ไอบูกับพารา** | x\nextra", "ไอบูกินกับพาราได้ไหม");
  assert.deepEqual(n, ["ไอบูโพรเฟนกินตอนท้องว่างได้ไหม", "ใครห้ามกินไอบูโพรเฟน", "ไอบูกับพารา"]);
  assert.deepEqual(parseNext("same question | other one here", "same question"), ["other one here"]);
});

import { sniffImage, cleanRead, matchDrugs } from "../src/identify.js";

test("photo checks: real image types only", () => {
  assert.equal(sniffImage(new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0])), "image/jpeg");
  assert.equal(sniffImage(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10, 0, 0, 0, 0])), "image/png");
  assert.equal(sniffImage(new TextEncoder().encode("RIFF1234WEBPVP8 ")), "image/webp");
  assert.equal(sniffImage(new TextEncoder().encode("<html><script>")), null);
  assert.equal(cleanRead({ kind: "rocket", genericNames: ["<b>x</b>", 5] }).kind, "unclear");
});

test("pack names match the right page", () => {
  const index = JSON.parse(readFileSync(new URL("../../data/search-index.json", import.meta.url)));
  const m = (g, b = []) => matchDrugs(cleanRead({ kind: "box", genericNames: g, brandNames: b }), index).map((x) => x.id);
  assert.equal(m(["Amoxicillin trihydrate", "Potassium clavulanate"])[0], "amoxicillin-clavulanate");
  assert.ok(!m(["Amoxicillin", "Clavulanic acid"]).includes("amoxicillin"));
  assert.equal(m(["Amoxicillin"])[0], "amoxicillin");
  assert.equal(m([], ["Zithromax"])[0], "azithromycin");
  assert.equal(m(["Ciprofloxacine"])[0], "ciprofloxacin");
  assert.equal(m(["Herpes zoster vaccine (recombinant, adjuvanted)"], ["Shingrix"])[0], "herpes-zoster-vaccine");
  assert.equal(m(["Metamizole sodium"], ["Novalgin"])[0], "metamizole");
  assert.deepEqual(m(["Loratadine"]), []);
  // Same first letters, different medicine: no match, so it becomes an add request.
  assert.deepEqual(m(["Ciprofibrate"]), []);
  assert.deepEqual(m(["Metamucil"]), []);
});

test("Latin names match from a word start only", () => {
  const index = JSON.parse(readFileSync(new URL("../../data/search-index.json", import.meta.url)));
  const m = (g, b = []) => matchDrugs(cleanRead({ kind: "box", genericNames: g, brandNames: b }), index).map((x) => x.id);
  assert.ok(!m(["Pneumococcal polysaccharide vaccine"], ["Pneumovax 23"]).includes("paracetamol"));
  assert.equal(m(["Pneumococcal polysaccharide vaccine"], ["Pneumovax 23"])[0], "pneumococcal-vaccine-adult");
  assert.ok(m([], ["Prevenar"]).includes("pcv-vaccine-children"));
  assert.equal(m(["inactivated influenza virus, split"])[0], "influenza-vaccine");
  assert.equal(m(["Human papillomavirus vaccine"], ["Gardasil"])[0], "hpv-vaccine");
  assert.deepEqual(findDrugs("co-amoxiclav กินกับนมได้ไหม", index, null), ["amoxicillin-clavulanate"]);
});
