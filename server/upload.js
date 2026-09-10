// Image upload handling for the admin console. Writes to /images with a
// random filename. Raster formats only (no SVG — SVG can carry scripts).
"use strict";

const path = require("node:path");
const fs = require("node:fs");
const crypto = require("node:crypto");
const multer = require("multer");

const IMAGES_DIR = path.join(__dirname, "..", "images");
fs.mkdirSync(IMAGES_DIR, { recursive: true });

const ALLOWED = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp"
};

const MAX_BYTES = 2 * 1024 * 1024;

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, IMAGES_DIR),
  filename: (_req, file, cb) => {
    const ext = ALLOWED[file.mimetype] || "bin";
    cb(null, crypto.randomBytes(9).toString("hex") + "." + ext);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: MAX_BYTES, files: 1 },
  fileFilter: (_req, file, cb) => cb(null, Boolean(ALLOWED[file.mimetype]))
});

module.exports = { upload, IMAGES_DIR, ALLOWED, MAX_BYTES };
