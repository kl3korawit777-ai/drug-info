// Sign in with Google: checks the ID token that Google's button gives the
// browser. No library: Google's public keys + node:crypto (RS256).
"use strict";

const { createPublicKey, verify } = require("node:crypto");

const CERTS_URL = "https://www.googleapis.com/oauth2/v3/certs";
const ISSUERS = new Set(["accounts.google.com", "https://accounts.google.com"]);
const SKEW_S = 60;

let cache = { keys: null, until: 0 };

// Google rotates its keys; keep them as long as its Cache-Control says.
async function googleKeys() {
  if (cache.keys && Date.now() < cache.until) return cache.keys;
  const r = await fetch(CERTS_URL);
  if (!r.ok) throw new Error("google_certs_" + r.status);
  const { keys } = await r.json();
  const m = /max-age=(\d+)/.exec(r.headers.get("cache-control") || "");
  cache = { keys, until: Date.now() + (m ? Number(m[1]) : 3600) * 1000 };
  return keys;
}

function b64urlJson(part) {
  return JSON.parse(Buffer.from(part, "base64url").toString("utf8"));
}

// Returns { sub, email, name } for a valid token, or throws.
async function verifyGoogleIdToken(token, { clientId, getKeys = googleKeys, now = Date.now() } = {}) {
  if (!clientId) throw new Error("not_configured");
  const parts = String(token || "").split(".");
  if (parts.length !== 3 || token.length > 4096) throw new Error("malformed");

  let header, claims;
  try {
    header = b64urlJson(parts[0]);
    claims = b64urlJson(parts[1]);
  } catch {
    throw new Error("malformed");
  }
  if (header.alg !== "RS256" || typeof header.kid !== "string") throw new Error("bad_alg");

  const jwk = (await getKeys()).find((k) => k.kid === header.kid && k.kty === "RSA");
  if (!jwk) throw new Error("unknown_key");
  const ok = verify(
    "RSA-SHA256",
    Buffer.from(parts[0] + "." + parts[1]),
    createPublicKey({ key: jwk, format: "jwk" }),
    Buffer.from(parts[2], "base64url")
  );
  if (!ok) throw new Error("bad_signature");

  const t = Math.floor(now / 1000);
  if (!ISSUERS.has(claims.iss)) throw new Error("bad_issuer");
  if (claims.aud !== clientId) throw new Error("bad_audience");
  if (typeof claims.exp !== "number" || claims.exp + SKEW_S < t) throw new Error("expired");
  if (typeof claims.iat === "number" && claims.iat - SKEW_S > t) throw new Error("not_yet_valid");
  if (typeof claims.sub !== "string" || !claims.sub) throw new Error("no_subject");
  if (claims.email_verified !== true || typeof claims.email !== "string") throw new Error("email_unverified");

  return { sub: claims.sub, email: claims.email.trim().toLowerCase(), name: claims.name || "" };
}

module.exports = { verifyGoogleIdToken };
