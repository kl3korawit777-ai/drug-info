// Authentication: password hashing (scrypt, no native deps), SQLite-backed
// sessions in an httpOnly cookie, and route guards.
"use strict";

const { scryptSync, randomBytes, timingSafeEqual } = require("node:crypto");
const { db } = require("./db");

const COOKIE = "sid";
const SESSION_DAYS = 14;
const isProd = () => process.env.NODE_ENV === "production";

// ─── Passwords ──────────────────────────────────────────────────
function hashPassword(pw) {
  const salt = randomBytes(16);
  const hash = scryptSync(pw, salt, 64);
  return "scrypt$" + salt.toString("hex") + "$" + hash.toString("hex");
}

function verifyPassword(pw, stored) {
  const parts = String(stored || "").split("$");
  if (parts.length !== 3 || parts[0] !== "scrypt") return false;
  const salt = Buffer.from(parts[1], "hex");
  const expected = Buffer.from(parts[2], "hex");
  let actual;
  try {
    actual = scryptSync(pw, salt, expected.length);
  } catch {
    return false;
  }
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

// ─── Sessions ───────────────────────────────────────────────────
function createSession(userId) {
  const sid = randomBytes(32).toString("base64url");
  const expires = new Date(Date.now() + SESSION_DAYS * 864e5).toISOString();
  db.prepare(
    "INSERT INTO sessions (sid, user_id, expires_at) VALUES (?, ?, ?)"
  ).run(sid, userId, expires);
  return { sid, expires };
}

function destroySession(sid) {
  if (sid) db.prepare("DELETE FROM sessions WHERE sid = ?").run(sid);
}

function setSessionCookie(res, sid) {
  res.cookie(COOKIE, sid, {
    httpOnly: true,
    sameSite: "lax",
    secure: isProd(),
    path: "/",
    maxAge: SESSION_DAYS * 864e5
  });
}

function clearSessionCookie(res) {
  res.clearCookie(COOKIE, { path: "/" });
}

function parseCookies(header) {
  const out = {};
  (header || "").split(";").forEach((pair) => {
    const i = pair.indexOf("=");
    if (i < 0) return;
    out[pair.slice(0, i).trim()] = decodeURIComponent(pair.slice(i + 1).trim());
  });
  return out;
}

// Attaches req.user (or null) and req.sid on every request.
function sessionMiddleware(req, _res, next) {
  const sid = parseCookies(req.headers.cookie)[COOKIE] || null;
  req.sid = sid;
  req.user = null;
  if (sid) {
    const row = db
      .prepare(
        `SELECT s.expires_at, u.id, u.email, u.role
           FROM sessions s JOIN users u ON u.id = s.user_id
          WHERE s.sid = ?`
      )
      .get(sid);
    if (row) {
      if (new Date(row.expires_at).getTime() < Date.now()) {
        destroySession(sid);
      } else {
        req.user = { id: row.id, email: row.email, role: row.role };
      }
    }
  }
  next();
}

// ─── Guards ─────────────────────────────────────────────────────
function requireAuth(req, res, next) {
  if (!req.user) return res.status(401).json({ error: "unauthenticated" });
  next();
}

const ROLE_RANK = { member: 1, editor: 2, admin: 3 };
function requireRole(min) {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ error: "unauthenticated" });
    if ((ROLE_RANK[req.user.role] || 0) < (ROLE_RANK[min] || 99)) {
      return res.status(403).json({ error: "forbidden" });
    }
    next();
  };
}

module.exports = {
  COOKIE,
  hashPassword,
  verifyPassword,
  createSession,
  destroySession,
  setSessionCookie,
  clearSessionCookie,
  sessionMiddleware,
  requireAuth,
  requireRole
};
