// Auth + account routes: register, login, logout, me.
"use strict";

const express = require("express");
const { z } = require("zod");
const { db } = require("../db");
const {
  hashPassword,
  verifyPassword,
  createSession,
  destroySession,
  setSessionCookie,
  clearSessionCookie,
  requireAuth
} = require("../auth");
const { verifyGoogleIdToken } = require("../google");

const router = express.Router();

const credentials = z.object({
  email: z.string().trim().toLowerCase().email().max(200),
  password: z.string().min(8).max(200)
});
const registerBody = credentials.extend({
  name: z.string().trim().min(1).max(120).optional()
});

// Very small in-memory rate limiter for login (per IP). Phase 7 hardens this.
const attempts = new Map();
function rateLimited(ip) {
  const now = Date.now();
  const rec = attempts.get(ip) || { count: 0, first: now };
  if (now - rec.first > 15 * 60 * 1000) {
    rec.count = 0;
    rec.first = now;
  }
  rec.count++;
  attempts.set(ip, rec);
  return rec.count > 5;
}
function clearAttempts(ip) {
  attempts.delete(ip);
}

function publicUser(u) {
  return { id: u.id, email: u.email, role: u.role };
}

router.post("/register", (req, res) => {
  const parsed = registerBody.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "invalid_input", issues: parsed.error.issues });
  }
  const { email, password } = parsed.data;

  const exists = db.prepare("SELECT 1 FROM users WHERE email = ?").get(email);
  if (exists) return res.status(409).json({ error: "email_taken" });

  const info = db
    .prepare("INSERT INTO users (email, password_hash, role) VALUES (?, ?, 'member')")
    .run(email, hashPassword(password));

  const { sid } = createSession(info.lastInsertRowid);
  setSessionCookie(res, sid);
  res.status(201).json({ user: { id: info.lastInsertRowid, email, role: "member" } });
});

router.post("/login", (req, res) => {
  const ip = req.ip || "unknown";
  if (rateLimited(ip)) {
    return res.status(429).json({ error: "too_many_attempts" });
  }

  const parsed = credentials.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "invalid_input" });
  }
  const { email, password } = parsed.data;

  const user = db
    .prepare("SELECT id, email, role, password_hash FROM users WHERE email = ?")
    .get(email);

  if (!user || !verifyPassword(password, user.password_hash)) {
    return res.status(401).json({ error: "invalid_credentials" });
  }

  clearAttempts(ip);
  const { sid } = createSession(user.id);
  setSessionCookie(res, sid);
  res.json({ user: publicUser(user) });
});

// ─── Sign in with Google (members only) ─────────────────────────
// The browser gets an ID token from Google's button and posts it here.
// Admin accounts never sign in this way: they keep email + password.
const googleClientId = () => (process.env.GOOGLE_CLIENT_ID || "").trim();

router.get("/google-config", (_req, res) => {
  res.json({ clientId: googleClientId() || null });
});

// Password hash for accounts made through Google: not a valid scrypt
// string, so password sign-in can never succeed for them.
const NO_PASSWORD = "google-only";

router.post("/google", async (req, res) => {
  const ip = req.ip || "unknown";
  if (rateLimited(ip)) return res.status(429).json({ error: "too_many_attempts" });
  if (!googleClientId()) return res.status(404).json({ error: "google_not_configured" });

  let g;
  try {
    g = await verifyGoogleIdToken(req.body && req.body.credential, { clientId: googleClientId() });
  } catch (err) {
    if (/^google_certs/.test(err.message)) return res.status(502).json({ error: "google_unavailable" });
    return res.status(401).json({ error: "google_invalid" });
  }

  let user = db.prepare("SELECT id, email, role FROM users WHERE google_sub = ?").get(g.sub);
  if (!user) {
    const byEmail = db.prepare("SELECT id, email, role, google_sub FROM users WHERE email = ?").get(g.email);
    if (byEmail) {
      if (byEmail.role !== "member") return res.status(403).json({ error: "google_admin_blocked" });
      if (byEmail.google_sub) return res.status(409).json({ error: "google_other_account" });
      // Google has confirmed this address belongs to the person: link it.
      db.prepare("UPDATE users SET google_sub = ? WHERE id = ?").run(g.sub, byEmail.id);
      user = byEmail;
    } else {
      const info = db
        .prepare("INSERT INTO users (email, password_hash, role, google_sub) VALUES (?, ?, 'member', ?)")
        .run(g.email, NO_PASSWORD, g.sub);
      user = { id: Number(info.lastInsertRowid), email: g.email, role: "member" };
    }
  }
  if (user.role !== "member") return res.status(403).json({ error: "google_admin_blocked" });

  clearAttempts(ip);
  const { sid } = createSession(user.id);
  setSessionCookie(res, sid);
  res.json({ user: publicUser(user) });
});

router.post("/logout", (req, res) => {
  destroySession(req.sid);
  clearSessionCookie(res);
  res.json({ ok: true });
});

router.get("/me", requireAuth, (req, res) => {
  res.json({ user: req.user });
});

module.exports = router;
