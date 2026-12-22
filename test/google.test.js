// node --test test/
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { generateKeyPairSync, sign } = require("node:crypto");
const { verifyGoogleIdToken } = require("../server/google");

const CLIENT = "123-abc.apps.googleusercontent.com";
const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const jwk = { ...publicKey.export({ format: "jwk" }), kid: "k1", alg: "RS256", use: "sig" };
const getKeys = async () => [jwk];
const now = Date.UTC(2026, 11, 22);
const t = Math.floor(now / 1000);

function token(claims, header = { alg: "RS256", kid: "k1", typ: "JWT" }, key = privateKey) {
  const enc = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const body = enc(header) + "." + enc(claims);
  return body + "." + sign("RSA-SHA256", Buffer.from(body), key).toString("base64url");
}
const good = { iss: "https://accounts.google.com", aud: CLIENT, sub: "1099", email: "A@Gmail.com", email_verified: true, iat: t - 10, exp: t + 3000, name: "A" };
const check = (tok) => verifyGoogleIdToken(tok, { clientId: CLIENT, getKeys, now });

test("a valid Google token gives sub and lower-case email", async () => {
  assert.deepEqual(await check(token(good)), { sub: "1099", email: "a@gmail.com", name: "A" });
});

test("bad tokens are refused", async () => {
  const other = generateKeyPairSync("rsa", { modulusLength: 2048 }).privateKey;
  const cases = {
    bad_signature: token(good, undefined, other),
    bad_audience: token({ ...good, aud: "someone-else" }),
    bad_issuer: token({ ...good, iss: "https://evil.example" }),
    expired: token({ ...good, exp: t - 3600 }),
    email_unverified: token({ ...good, email_verified: false }),
    bad_alg: token(good, { alg: "none", kid: "k1" }),
    unknown_key: token(good, { alg: "RS256", kid: "k9" }),
    malformed: "not.a-token"
  };
  for (const [reason, tok] of Object.entries(cases)) {
    await assert.rejects(check(tok), new RegExp(reason), reason);
  }
  await assert.rejects(verifyGoogleIdToken(token(good), { clientId: "", getKeys, now }), /not_configured/);
});
