# Single-container deploy. SQLite DB + uploaded images live on a mounted
# volume (see DATA_DIR / images path notes in README).
FROM node:22-slim

ENV NODE_ENV=production
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --omit=dev

COPY . .

# Persist these across deploys by mounting a volume at /app/data (and, if you
# want uploads to survive too, /app/images).
VOLUME ["/app/data", "/app/images"]

EXPOSE 8000
CMD ["node", "server/index.js"]
