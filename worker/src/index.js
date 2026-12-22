// Panta AI: POST /api/chat -> Server-Sent Events.
// The browser never sees the Anthropic API key; it lives in a Worker secret.
import Anthropic from "@anthropic-ai/sdk";
import { findDrugs, norm } from "./retrieve.js";
import { buildContext } from "./sections.js";
import { isEmergency, EMERGENCY_REPLY } from "./safety.js";
import { SYSTEM_PROMPT, userMessage, catalogMessage, REFUSAL_REPLY, NOT_FOUND_REPLY } from "./prompt.js";
import { smallTalk } from "./smalltalk.js";
import { followupsFor } from "./followups.js";
import { MAX_IMAGE_BYTES, sniffImage, base64ToBytes, matchDrugs, readPack, MOCK_READ } from "./identify.js";

const MAX_QUESTION = 500;
const MAX_HISTORY = 4;          // turns of conversation the browser may send back
const MAX_HISTORY_ANSWER = 1200; // characters kept from each earlier answer
const ID_RE = /^[a-z0-9-]{1,60}$/;
const CACHE_MS = 10 * 60 * 1000;
let dataCache = null; // { at, index, drugs, site }

function allowedOrigin(request, env) {
  const origin = request.headers.get("Origin") || "";
  const list = String(env.ALLOWED_ORIGINS || "").split(",").map((s) => s.trim()).filter(Boolean);
  return list.includes(origin) ? origin : null;
}

function corsHeaders(origin) {
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin"
  };
}

function json(status, body, origin) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...(origin ? corsHeaders(origin) : {}) }
  });
}

async function sha256(text) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function loadData(env) {
  const site = String(env.SITE_URL || "").replace(/\/$/, "");
  if (dataCache && dataCache.site === site && Date.now() - dataCache.at < CACHE_MS) return dataCache;
  const [index, drugs] = await Promise.all(
    ["data/search-index.json", "data/drugs.json"].map(async (p) => {
      const r = await fetch(`${site}/${p}`, { cf: { cacheTtl: 600 } });
      if (!r.ok) throw new Error(`fetch ${p}: ${r.status}`);
      return r.json();
    })
  );
  dataCache = { at: Date.now(), index, drugs, site };
  return dataCache;
}

// Counts per hashed IP per UTC day. Returns false when over the limit.
// DAILY_LIMIT "0" turns the limit off.
async function takeQuota(env, request) {
  if (!env.RATE || env.DAILY_LIMIT === "0") return true;
  const ip = request.headers.get("CF-Connecting-IP") || "local";
  const day = new Date().toISOString().slice(0, 10);
  const key = "q:" + (await sha256(day + "|" + ip)).slice(0, 32);
  const used = Number((await env.RATE.get(key)) || 0);
  if (used >= Number(env.DAILY_LIMIT || 20)) return false;
  await env.RATE.put(key, String(used + 1), { expirationTtl: 60 * 60 * 26 });
  return true;
}

// Board step 9: remember what people asked for that the site lacks.
// Only a normalised, shortened form of the question; no IP, no full text.
async function recordMiss(env, question) {
  if (!env.MISSES) return;
  const key = "m:" + norm(question).slice(0, 60);
  const n = Number((await env.MISSES.get(key)) || 0);
  await env.MISSES.put(key, String(n + 1), { expirationTtl: 60 * 60 * 24 * 90 });
}

function sseStream(origin) {
  const { readable, writable } = new TransformStream();
  const writer = writable.getWriter();
  const enc = new TextEncoder();
  const send = (obj) => writer.write(enc.encode(`data: ${JSON.stringify(obj)}\n\n`));
  const response = new Response(readable, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-store",
      ...corsHeaders(origin)
    }
  });
  return { response, send, close: () => writer.close() };
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// MOCK=1: no API call. Streams a canned answer built from the same retrieved
// data so the whole pipeline can be tested without a key.
async function mockAnswer(send, records, fields, question, lang) {
  const d = records[0];
  const name = (d.name && (d.name[lang] || d.name.th)) || d.id;
  const field = fields.find((f) => f !== "summary" && d[f]) || "summary";
  const sec = field === "summaryTable" ? "summary" : field;
  const text =
    (lang === "en" ? "[Mock mode] Question: " : "[โหมดจำลอง] คำถาม: ") + question + "\n" +
    (lang === "en" ? "Found: " : "พบข้อมูล: ") + records.map((r) => r.id).join(", ") + "\n" +
    (lang === "en" ? `From the ${sec} section of ${name}.` : `ดูหัวข้อ ${sec} ของ ${name}`) + "\n" +
    records.map((r) => `[[${r.id}#${sec}]]`).join(" ");
  for (const chunk of text.match(/[\s\S]{1,12}/g)) {
    await send({ type: "delta", text: chunk });
    await sleep(25);
  }
}

async function claudeAnswer(env, send, content, lang) {
  const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY });
  const stream = client.messages.stream({
    model: env.MODEL || "claude-haiku-5-5",
    // "medium": the model checks the data before it starts writing, so it
    // does not open with "yes" and correct itself mid-answer.
    max_tokens: 2000,
    output_config: { effort: env.CHAT_EFFORT || "medium" },
    system: [{ type: "text", text: SYSTEM_PROMPT, cache_control: { type: "ephemeral" } }],
    messages: [{ role: "user", content }]
  });
  // The answer streams to the visitor; the "<<next>> q1 | q2 | q3" line at
  // the end does not. A few characters are held back so a marker split over
  // two deltas never leaks.
  let full = "", sent = 0, cut = -1;
  for await (const event of stream) {
    if (event.type !== "content_block_delta" || event.delta.type !== "text_delta") continue;
    full += event.delta.text;
    if (cut < 0) cut = full.indexOf(NEXT_MARK);
    const upTo = cut >= 0 ? cut : full.length - (NEXT_MARK.length - 1);
    if (upTo > sent) { await send({ type: "delta", text: full.slice(sent, upTo) }); sent = upTo; }
  }
  if (cut < 0 && full.length > sent) await send({ type: "delta", text: full.slice(sent) });
  const final = await stream.finalMessage();
  if (final.stop_reason === "refusal") {
    await send({ type: "replace", text: REFUSAL_REPLY[lang] });
    return { stop: final.stop_reason, next: [] };
  }
  console.log(JSON.stringify({ usage: final.usage, stop: final.stop_reason }));
  return { stop: final.stop_reason, next: cut >= 0 ? parseNext(full.slice(cut + NEXT_MARK.length)) : [] };
}

const NEXT_MARK = "<<next>>";

// "a | b | c" from the model -> up to 3 short, plain questions.
export function parseNext(text, question = "") {
  const q = String(question).replace(/\s+/g, "").toLowerCase();
  const seen = new Set();
  return String(text).split("\n")[0].split("|")
    .map((s) => s.replace(/\[\[[^\]]*\]\]|[<>\[\]{}*#]/g, "").replace(/\s+/g, " ").trim())
    .filter((s) => {
      const k = s.replace(/\s+/g, "").toLowerCase();
      if ([...s].length < 4 || [...s].length > 80 || k === q || seen.has(k)) return false;
      seen.add(k);
      return true;
    })
    .slice(0, 3);
}

// One line per page: id | Thai name | English name | category | used for.
// "Used for" comes from the page itself, so symptom questions are matched
// against the site's own text, not the model's general knowledge.
function catalogText(data, lang) {
  return data.drugs.map((d) => {
    const use = d.indications || d.ageRange || d.summary || "";
    const text = typeof use === "string" ? use : use[lang] || use.th || use.en || "";
    const short = [...text.replace(/\s+/g, " ")].slice(0, 110).join("");
    return [d.id, d.name && d.name.th, d.name && d.name.en, d.category, short].join(" | ");
  }).join("\n");
}

// Earlier turns sent back by the browser. Untrusted: sizes are capped, tags
// are stripped so a turn cannot close the <history> block early.
function cleanHistory(raw) {
  if (!Array.isArray(raw)) return [];
  const strip = (v, max) => [...String(v || "").replace(/<\/?[a-z_]+[^>]*>/gi, " ")].slice(0, max).join("").trim();
  return raw.slice(-MAX_HISTORY).map((h) => ({
    q: strip(h && h.q, MAX_QUESTION),
    a: strip(h && h.a, MAX_HISTORY_ANSWER),
    drugs: Array.isArray(h && h.drugs) ? h.drugs.filter((id) => typeof id === "string" && ID_RE.test(id)).slice(0, 3) : []
  })).filter((h) => h.q);
}

// "แล้วกินกับไอบูล่ะ" / "what about with ibuprofen?" keeps the earlier medicine in the answer.
const FOLLOW_UP = /^(แล้ว|และ|ส่วน|กับ|ถ้า|งั้น|what about|and\b|how about|with\b|also\b)/i;

// 👍 / 👎 under an answer. Kept like misses: a vote, the medicines, and a
// normalised, shortened question. No IP, no answer text. Same KV as misses.
async function handleFeedback(request, env, origin) {
  let body;
  try {
    body = await request.json();
  } catch {
    return json(400, { error: "bad_json" }, origin);
  }
  const vote = body.vote === "up" || body.vote === "down" ? body.vote : null;
  const q = typeof body.question === "string" ? norm(body.question).slice(0, 60) : "";
  if (!vote || !q) return json(400, { error: "bad_vote" }, origin);
  const topic = (Array.isArray(body.topic) ? body.topic : []).filter((id) => typeof id === "string" && ID_RE.test(id)).slice(0, 3);
  if (env.MISSES) {
    const key = `f:${vote}:${topic.join(",") || "-"}:${q}`;
    const n = Number((await env.MISSES.get(key)) || 0);
    await env.MISSES.put(key, String(n + 1), { expirationTtl: 60 * 60 * 24 * 180 });
  }
  return json(200, { ok: true }, origin);
}

// Phase 3: photo of a pack -> likely pages on the site.
// The photo is read once and dropped: never stored, never logged.
async function handleIdentify(request, env, origin) {
  const len = Number(request.headers.get("Content-Length") || 0);
  if (len > MAX_IMAGE_BYTES * 1.4 + 2000) return json(413, { error: "too_large" }, origin);
  let body;
  try {
    body = await request.json();
  } catch {
    return json(400, { error: "bad_json" }, origin);
  }
  const lang = body.lang === "en" ? "en" : "th";
  const b64 = typeof body.image === "string" ? body.image.replace(/^data:[^,]*,/, "") : "";
  if (!b64 || !/^[A-Za-z0-9+/=]+$/.test(b64)) return json(400, { error: "bad_image" }, origin);
  if (b64.length * 0.75 > MAX_IMAGE_BYTES) return json(413, { error: "too_large" }, origin);
  let bytes;
  try {
    bytes = base64ToBytes(b64);
  } catch {
    return json(400, { error: "bad_image" }, origin);
  }
  const mediaType = sniffImage(bytes);
  if (!mediaType) return json(400, { error: "bad_image" }, origin);
  if (!(await takeQuota(env, request))) return json(429, { error: "limit" }, origin);

  let read;
  try {
    read = env.MOCK === "1" ? MOCK_READ : await readPack(new Anthropic({ apiKey: env.ANTHROPIC_API_KEY }), env, b64, mediaType);
  } catch (err) {
    console.error(err && err.status ? "identify api " + err.status : err);
    return json(502, { error: err && err.status === 529 ? "busy" : "failed" }, origin);
  }
  if (!read) return json(200, { kind: "unclear", matches: [] }, origin);

  const out = { kind: read.kind, confidence: read.confidence,
    read: { generic: read.genericNames, brand: read.brandNames, strength: read.strength }, matches: [] };
  if (!["box", "blister", "bottle", "vial"].includes(read.kind)) return json(200, out, origin);

  const data = await loadData(env);
  const byId = new Map(data.drugs.map((d) => [d.id, d]));
  out.matches = matchDrugs(read, data.index, data.drugs)
    .filter((m) => byId.has(m.id))
    .map((m) => {
      const d = byId.get(m.id);
      return { ...m, name: (d.name && (d.name[lang] || d.name.th)) || m.id, kind: d.kind || "drug",
        followups: followupsFor(d, ["summary"], lang) };
    });
  // Board: a pack the site lacks becomes a request to add it. Names only.
  const asked = read.genericNames[0] || read.brandNames[0];
  if (!out.matches.length && asked && env.MISSES) {
    const key = "r:" + norm(asked).slice(0, 60);
    const n = Number((await env.MISSES.get(key)) || 0);
    await env.MISSES.put(key, String(n + 1), { expirationTtl: 60 * 60 * 24 * 180 });
  }
  return json(200, out, origin);
}

async function handleChat(request, env, origin, ctx) {
  let body;
  try {
    body = await request.json();
  } catch {
    return json(400, { error: "bad_json" }, origin);
  }
  const question = typeof body.question === "string" ? body.question.trim() : "";
  const lang = body.lang === "en" ? "en" : "th";
  const drugId = typeof body.drugId === "string" && ID_RE.test(body.drugId) ? body.drugId : null;
  const history = cleanHistory(body.history);
  if (!question) return json(400, { error: "empty" }, origin);
  if ([...question].length > MAX_QUESTION) return json(400, { error: "too_long", max: MAX_QUESTION }, origin);

  if (!(await takeQuota(env, request))) {
    return json(429, {
      error: "rate_limited",
      message: lang === "en"
        ? `You've reached today's limit of ${env.DAILY_LIMIT || 20} questions. Please come back tomorrow.`
        : `วันนี้ถามครบ ${env.DAILY_LIMIT || 20} คำถามแล้ว กลับมาถามใหม่พรุ่งนี้นะ`
    }, origin);
  }

  const { response, send, close } = sseStream(origin);
  const run = async () => {
    try {
      if (isEmergency(question)) {
        await send({ type: "delta", text: EMERGENCY_REPLY[lang] });
        await send({ type: "done", drugs: [], emergency: true });
        return;
      }
      const data = await loadData(env);
      let ids = findDrugs(question, data.index, drugId);
      // The medicine the conversation was about, from the latest earlier turn that had one.
      const known = new Set(data.drugs.map((d) => d.id));
      const last = [...history].reverse().find((h) => h.drugs.length);
      const prev = last ? last.drugs.filter((id) => known.has(id)) : [];
      const asked = ids.length > 0;
      if (!asked && prev.length && !smallTalk(question, lang)) ids = prev;
      else if (asked && prev.length && FOLLOW_UP.test(question)) ids = [...new Set([...ids, ...prev])].slice(0, 3);
      const records = ids.map((id) => data.drugs.find((d) => d.id === id)).filter(Boolean);
      const drugs = records.map((d) => ({ id: d.id, name: d.name && (d.name[lang] || d.name.th) }));
      if (!records.length) {
        // Greetings, thanks, "who are you": fixed replies, no AI call.
        const talk = smallTalk(question, lang);
        if (talk) {
          await send({ type: "delta", text: talk.text });
          await send({ type: "done", drugs: [], smallTalk: talk.intent, pose: talk.pose, suggest: talk.suggest });
          return;
        }
        await recordMiss(env, question);
        // Anything else that names no medicine: let Panta point to pages from the catalog.
        if (env.MOCK === "1") {
          await send({ type: "delta", text: NOT_FOUND_REPLY[lang] });
          await send({ type: "done", drugs: [], notFound: true, suggest: true });
          return;
        }
        const res = await claudeAnswer(env, send, catalogMessage(catalogText(data, lang), question, lang, history), lang);
        const all = data.drugs.map((d) => ({ id: d.id, name: d.name && (d.name[lang] || d.name.th) }));
        const next = parseNext(res.next.join(" | "), question);
        await send({ type: "done", drugs: all, general: true, suggest: true, followups: next });
        return;
      }
      const { text: context, fields } = buildContext(records, question, lang);
      // Next questions: the ones the model wrote for this answer, or the
      // fixed per-medicine templates if it wrote none.
      let next = [];
      if (env.MOCK === "1") await mockAnswer(send, records, fields, question, lang);
      else next = parseNext((await claudeAnswer(env, send, userMessage(context, question, lang, history), lang)).next.join(" | "), question);
      if (next.length < 2) next = followupsFor(records[0], fields, lang);
      await send({ type: "done", drugs, topic: records.map((d) => d.id), followups: next });
    } catch (err) {
      console.error(err && err.stack ? err.stack : err);
      const busy = err instanceof Anthropic.RateLimitError || err instanceof Anthropic.InternalServerError;
      await send({ type: "error", code: busy ? "busy" : "failed" });
    } finally {
      await close();
    }
  };
  if (ctx && ctx.waitUntil) ctx.waitUntil(run()); else run();
  return response;
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const origin = allowedOrigin(request, env);

    if (request.method === "OPTIONS") {
      return origin ? new Response(null, { status: 204, headers: corsHeaders(origin) }) : new Response(null, { status: 403 });
    }
    if (url.pathname === "/api/health" && request.method === "GET") {
      return json(200, { ok: true, mock: env.MOCK === "1" }, origin);
    }
    if (url.pathname === "/api/feedback" && request.method === "POST") {
      if (!origin) return json(403, { error: "origin_not_allowed" }, null);
      return handleFeedback(request, env, origin);
    }
    if (url.pathname === "/api/identify" && request.method === "POST") {
      if (!origin) return json(403, { error: "origin_not_allowed" }, null);
      return handleIdentify(request, env, origin);
    }
    if (url.pathname === "/api/chat" && request.method === "POST") {
      if (!origin) return json(403, { error: "origin_not_allowed" }, null);
      return handleChat(request, env, origin, ctx);
    }
    return json(404, { error: "not_found" }, origin);
  }
};
