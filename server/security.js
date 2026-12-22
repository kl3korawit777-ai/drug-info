// Security middleware: helmet headers (with a CSP tuned for this app),
// a double-submit CSRF guard, and rate limiters.
"use strict";

const { randomBytes } = require("node:crypto");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");

const isProd = () => process.env.NODE_ENV === "production";

// ─── Helmet / CSP ───────────────────────────────────────────────
// The frontend loads GSAP from cdnjs and background images from Unsplash;
// everything else is same-origin.
const helmetMw = helmet({
  contentSecurityPolicy: {
    directives: {
      "default-src": ["'self'"],
      // accounts.google.com/gsi: the "Sign in with Google" button (login.html).
      "script-src": ["'self'", "https://cdnjs.cloudflare.com", "https://accounts.google.com/gsi/client"],
      "style-src": ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com", "https://accounts.google.com/gsi/style"],
      "frame-src": ["https://accounts.google.com/gsi/"],
      "img-src": ["'self'", "data:", "blob:", "https://images.unsplash.com", "https://cdn.21st.dev"],
      // Panta AI chat Worker (worker/). Set CHAT_ORIGIN in .env once it is deployed.
      "connect-src": ["'self'", "https://accounts.google.com/gsi/"].concat(process.env.CHAT_ORIGIN ? [process.env.CHAT_ORIGIN] : isProd() ? ["https://pharrex-chat.pharrex-chat-worker.workers.dev"] : ["https://pharrex-chat.pharrex-chat-worker.workers.dev", "http://localhost:8787"]),
      "font-src": ["'self'", "data:", "https://fonts.gstatic.com"],
      "object-src": ["'none'"],
      "base-uri": ["'self'"],
      "frame-ancestors": ["'self'"],
      "upgrade-insecure-requests": isProd() ? [] : null
    }
  },
  crossOriginEmbedderPolicy: false,
  // Google's sign-in popup must be able to report back to this page.
  crossOriginOpenerPolicy: { policy: "same-origin-allow-popups" },
  hsts: isProd() ? { maxAge: 15552000, includeSubDomains: true } : false
});

function parseCookies(header) {
  const out = {};
  (header || "").split(";").forEach((p) => {
    const i = p.indexOf("=");
    if (i > 0) out[p.slice(0, i).trim()] = decodeURIComponent(p.slice(i + 1).trim());
  });
  return out;
}

// ─── CSRF (double-submit cookie) ────────────────────────────────
// A non-httpOnly `csrf` cookie is mirrored by the client into an
// `x-csrf-token` header on every mutating /api request (js/csrf.js does this).
const MUTATING = new Set(["POST", "PUT", "DELETE", "PATCH"]);

function csrf(req, res, next) {
  let token = parseCookies(req.headers.cookie).csrf;
  if (!token) {
    token = randomBytes(18).toString("hex");
    res.cookie("csrf", token, {
      sameSite: "lax",
      secure: isProd(),
      path: "/",
      maxAge: 30 * 864e5
    });
  }
  if (MUTATING.has(req.method) && req.path.startsWith("/api/")) {
    if (!req.get("x-csrf-token") || req.get("x-csrf-token") !== token) {
      return res.status(403).json({ error: "bad_csrf" });
    }
  }
  next();
}

// ─── Rate limiters ──────────────────────────────────────────────
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30, // per IP per 15 min across all /api/auth/*
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "too_many_requests" }
});

const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "too_many_requests" }
});

module.exports = { helmetMw, csrf, authLimiter, apiLimiter };
