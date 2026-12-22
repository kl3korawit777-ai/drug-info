// Panta AI: POST /api/chat -> Server-Sent Events.
// The browser never sees the Anthropic API key; it lives in a Worker secret.
import Anthropic from "@anthropic-ai/sdk";
import { findDrugs, norm } from "./retrieve.js";
import { buildContext } from "./sections.js";
import { isEmergency, EMERGENCY_REPLY } from "./safety.js";
import { SYSTEM_PROMPT, userMessage, REFUSAL_REPLY, NOT_FOUND_REPLY } from "./prompt.js";

const MAX_QUESTION = 500;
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

async function claudeAnswer(env, send, context, question, lang) {
  const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY });
  const stream = client.messages.stream({
    model: env.MODEL || "claude-haiku-5-5",
    max_tokens: 1500,
    output_config: { effort: "low" },
    system: [{ type: "text", text: SYSTEM_PROMPT, cache_control: { type: "ephemeral" } }],
    messages: [{ role: "user", content: userMessage(context, question, lang) }]
  });
  for await (const event of stream) {
    if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
      await send({ type: "delta", text: event.delta.text });
    }
  }
  const final = await stream.finalMessage();
  if (final.stop_reason === "refusal") await send({ type: "replace", text: REFUSAL_REPLY[lang] });
  console.log(JSON.stringify({ usage: final.usage, stop: final.stop_reason }));
  return final.stop_reason;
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
  const drugId = typeof body.drugId === "string" && /^[a-z0-9-]{1,60}$/.test(body.drugId) ? body.drugId : null;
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
      const ids = findDrugs(question, data.index, drugId);
      const records = ids.map((id) => data.drugs.find((d) => d.id === id)).filter(Boolean);
      const drugs = records.map((d) => ({ id: d.id, name: d.name && (d.name[lang] || d.name.th) }));
      if (!records.length) {
        await recordMiss(env, question);
        await send({ type: "delta", text: NOT_FOUND_REPLY[lang] });
        await send({ type: "done", drugs: [], notFound: true });
        return;
      }
      const { text: context, fields } = buildContext(records, question, lang);
      if (env.MOCK === "1") await mockAnswer(send, records, fields, question, lang);
      else await claudeAnswer(env, send, context, question, lang);
      await send({ type: "done", drugs });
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
    if (url.pathname === "/api/chat" && request.method === "POST") {
      if (!origin) return json(403, { error: "origin_not_allowed" }, null);
      return handleChat(request, env, origin, ctx);
    }
    return json(404, { error: "not_found" }, origin);
  }
};
