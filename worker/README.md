# Panta AI chat Worker

Cloudflare Worker that answers questions on the Pharrex site. It keeps the
Anthropic API key out of the browser, can limit each visitor's questions per
day (`DAILY_LIMIT` in wrangler.toml, "0" = no limit), screens emergency questions before any AI call, and answers only from
`data/drugs.json` on the live site (refetched every 10 minutes).

## Local test (no account needed)

```
npm install
npm run dev          # mock answers, reads data from http://localhost:8000
```

In another terminal, from the repo root: `npm run static`, then open
http://localhost:8000. On localhost the chat uses http://localhost:8787
automatically. `npm test` runs the search, section and safety tests.

## First deploy

1. Create a free Cloudflare account and a Claude Console account
   (platform.claude.com, separate from claude.ai). Add credit and create an
   API key in the Console.
2. In this folder, type these yourself (never paste the key into a chat):
   ```
   npx wrangler login
   npx wrangler kv namespace create RATE
   npx wrangler kv namespace create MISSES
   npx wrangler secret put ANTHROPIC_API_KEY
   ```
3. Put the two KV ids printed in step 2 into `wrangler.toml`, and confirm
   the `MODEL` value there.
4. `npx wrangler deploy` prints a `*.workers.dev` URL. Put it in
   `<meta name="pharrex-chat-url" content="...">` in home.html, drug.html and
   compare.html (already done for pharrex-chat.pharrex-chat-worker.workers.dev),
   then commit and push. The chat button appears on the live
   site once that URL answers `/api/health`.

## Questions nobody could answer

`npx wrangler kv key list --binding MISSES --remote` lists normalised
questions that matched no medicine (no IPs, no full text), to help choose
which medicines to add next.

Keys starting with `m:` are misses (no medicine named). Keys starting with
`f:up:` / `f:down:` are 👍 / 👎 votes, as `f:<vote>:<medicine ids>:<question>`.
Review both now and then: add missing names to `synonyms` in the data, add
pages people ask for, and fix answers that get 👎.
