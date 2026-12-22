// Find which drugs a question is about, using data/search-index.json.
// Same normalisation as getFiltered() in js/app.js, plus a small edit
// distance for misspelled Latin names ("augmentim" -> Augmentin).

export function norm(s) {
  return String(s || "").toLowerCase().replace(/[\s.\-_/()]+/g, "");
}

const LATIN_TOKEN = /[a-z][a-z0-9]*/g;

export function levenshtein(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let rowMin = i;
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (cur[j] < rowMin) rowMin = cur[j];
    }
    if (rowMin > max) return max + 1;
    prev = cur;
  }
  return prev[b.length];
}

// "เมตามิโซล (ไดไพโรน)" is also searchable as "เมตามิโซล" and "ไดไพโรน".
function nameParts(name) {
  if (!name) return [];
  const parts = name.split(/[()]/).map((p) => p.trim()).filter(Boolean);
  return parts.length > 1 ? [name, ...parts] : [name];
}

function termsOf(entry) {
  return [...nameParts(entry.th), ...nameParts(entry.en), ...(entry.brands || []), ...(entry.synonyms || [])]
    .filter(Boolean)
    .map((t) => ({ raw: t, n: norm(t) }))
    .filter((t) => t.n.length >= 2);
}

// Returns up to `limit` ids, best first. `currentId` (the drug page the user
// is on) always comes first when it exists in the index.
export function findDrugs(question, index, currentId, limit = 3) {
  const q = norm(question);
  const tokens = String(question || "").toLowerCase().match(LATIN_TOKEN) || [];
  // Latin names only count from a word start: "Calpol" must not be found
  // inside "pneumococcal polysaccharide". Joins of 1-4 neighbouring words
  // still find "co-amoxiclav" or "Prevnar 13".
  const words = String(question || "").toLowerCase().match(/[a-z0-9]+/g) || [];
  const joins = new Set();
  for (let i = 0; i < words.length; i++) {
    let j = "";
    for (let k = i; k < Math.min(words.length, i + 4); k++) { j += words[k]; joins.add(j); }
  }
  const hits = [];

  for (const entry of index) {
    let best = null;
    for (const t of termsOf(entry)) {
      const latin = /^[a-z0-9]+$/.test(t.n);
      let score = 0;
      if (latin && t.n.length <= 4) {
        // Short codes (ASA, AMC, dT) only as whole words, never inside another word.
        if (tokens.includes(t.n)) score = 100 + t.n.length;
      } else if (latin ? joins.has(t.n) : q.includes(t.n)) {
        score = 100 + t.n.length;
      } else if (latin && t.n.length >= 5) {
        const max = t.n.length >= 8 ? 2 : 1;
        for (const tok of tokens) {
          if (tok.length >= 5 && levenshtein(tok, t.n, max) <= max) {
            score = 50 + t.n.length;
            break;
          }
        }
      }
      if (score && (!best || score > best.score)) best = { score, term: t.n };
    }
    if (best) hits.push({ id: entry.id, ...best });
  }

  // "amoxicillin" inside "amoxicillin/clavulanate": keep only the longer match.
  const kept = hits.filter(
    (h) => !hits.some((o) => o !== h && o.term !== h.term && o.term.includes(h.term) && o.score >= h.score)
  );
  kept.sort((a, b) => b.score - a.score);

  const ids = kept.map((h) => h.id);
  if (currentId && index.some((e) => e.id === currentId)) {
    return [currentId, ...ids.filter((id) => id !== currentId)].slice(0, limit);
  }
  return ids.slice(0, limit);
}
