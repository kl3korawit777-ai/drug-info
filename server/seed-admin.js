// Create the first admin account from ADMIN_EMAIL / ADMIN_PASSWORD.
// Idempotent: if the email already exists it only (optionally) resets the role.
"use strict";

const { db } = require("./db");
const { hashPassword } = require("./auth");

const email = (process.env.ADMIN_EMAIL || "").trim().toLowerCase();
const password = process.env.ADMIN_PASSWORD || "";

if (!email || !password) {
  console.error("Set ADMIN_EMAIL and ADMIN_PASSWORD (in .env) first.");
  process.exit(1);
}
if (password.length < 8) {
  console.error("ADMIN_PASSWORD must be at least 8 characters.");
  process.exit(1);
}

const existing = db.prepare("SELECT id, role FROM users WHERE email = ?").get(email);

if (existing) {
  if (existing.role !== "admin") {
    db.prepare("UPDATE users SET role = 'admin' WHERE id = ?").run(existing.id);
    console.log("Promoted existing user to admin:", email);
  } else {
    console.log("Admin already exists:", email);
  }
} else {
  db.prepare(
    "INSERT INTO users (email, password_hash, role) VALUES (?, ?, 'admin')"
  ).run(email, hashPassword(password));
  console.log("Created admin:", email);
}
