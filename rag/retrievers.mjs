// Hybrid retrieval (BM25 + vector + graph), weighted RRF, deterministic lexical-cross reranking, and compression.
import { tokenize, cosine, estimateTokens, TICKET_RE } from './util.mjs';

export class BM25 {
  constructor(chunks, { k1 = 1.2, b = 0.75 } = {}) {
    this.k1 = k1;
    this.b = b;
    this.docs = chunks.map((c) => {
      const t = tokenize(c.text);
      const tf = new Map();
      for (const w of t) tf.set(w, (tf.get(w) ?? 0) + 1);
      return { id: c.id, tf, len: t.length };
    });
    this.avg = this.docs.reduce((a, d) => a + d.len, 0) / (this.docs.length || 1);
    this.df = new Map();
    for (const d of this.docs) for (const w of d.tf.keys()) this.df.set(w, (this.df.get(w) ?? 0) + 1);
  }
  idf(w) {
    const n = this.df.get(w) ?? 0;
    return Math.log(1 + (this.docs.length - n + 0.5) / (n + 0.5));
  }
  search(query, limit, allowed) {
    const q = [...new Set(tokenize(query))];
    const out = [];
    for (const d of this.docs) {
      if (allowed && !allowed.has(d.id)) continue;
      let s = 0;
      for (const w of q) {
        const f = d.tf.get(w);
        if (!f) continue;
        s += (this.idf(w) * (f * (this.k1 + 1))) / (f + this.k1 * (1 - this.b + (this.b * d.len) / this.avg));
      }
      if (s > 0) out.push({ id: d.id, score: s });
    }
    return out.sort((a, b) => b.score - a.score).slice(0, limit);
  }
}

export function vectorSearch(chunks, qv, limit, allowed) {
  const out = [];
  for (const c of chunks) {
    if (allowed && !allowed.has(c.id)) continue;
    const s = cosine(qv, c.vector);
    if (s > 0.05) out.push({ id: c.id, score: s });
  }
  return out.sort((a, b) => b.score - a.score).slice(0, limit);
}

export function graphSearch(graph, chunksByDoc, seeds, { maxHops = 2, limit = 40, allowed, rels = null } = {}) {
  const dist = new Map();
  const queue = [];
  for (const s of seeds) {
    if (graph.nodes[s]) {
      dist.set(s, 0);
      queue.push(s);
    }
  }
  while (queue.length) {
    const n = queue.shift();
    const d = dist.get(n);
    if (d >= maxHops) continue;
    for (const e of graph.adj[n] ?? []) {
      if (rels && !rels.includes(e.rel)) continue;
      if (!dist.has(e.to)) {
        dist.set(e.to, d + 1);
        queue.push(e.to);
      }
    }
  }
  const out = [];
  for (const [node, d] of dist) {
    const docId = graph.nodes[node]?.docId ?? node;
    for (const cid of chunksByDoc.get(docId) ?? []) {
      if (allowed && !allowed.has(cid)) continue;
      out.push({ id: cid, score: 1 / (1 + d), via: node, hops: d, nodeTitle: graph.nodes[node]?.title });
    }
  }
  const best = new Map();
  for (const r of out) if (!best.has(r.id) || best.get(r.id).score < r.score) best.set(r.id, r);
  return [...best.values()].sort((a, b) => b.score - a.score).slice(0, limit);
}

export function rrf(lists, { k = 60 } = {}) {
  const fused = new Map();
  for (const { name, weight = 1, results } of lists) {
    results.forEach((r, rank) => {
      const cur = fused.get(r.id) ?? { id: r.id, score: 0, sources: {} };
      cur.score += weight / (k + rank + 1);
      cur.sources[name] = { rank: rank + 1, score: Math.round(r.score * 1000) / 1000, ...(r.via ? { via: r.via, hops: r.hops } : {}) };
      fused.set(r.id, cur);
    });
  }
  return [...fused.values()].sort((a, b) => b.score - a.score);
}

export function rerank(query, cands, { intentTypes = [] } = {}) {
  const q = tokenize(query);
  const qset = [...new Set(q)];
  const ids = [...String(query).toUpperCase().matchAll(TICKET_RE)].map((m) => m[0]);
  const results = cands
    .map((c) => {
      const toks = tokenize(c.text);
      const set = new Set(toks);
      const coverage = qset.length ? qset.filter((t) => set.has(t)).length / qset.length : 0;
      let proximity = 0;
      for (let i = 0; i + 1 < q.length; i++) {
        const a = toks.indexOf(q[i]);
        if (a >= 0 && toks.slice(a + 1, a + 6).includes(q[i + 1])) proximity++;
      }
      proximity = q.length > 1 ? proximity / (q.length - 1) : 0;
      const head = c.heading ? tokenize(c.heading) : [];
      const headHit = head.length ? qset.filter((t) => head.includes(t)).length / qset.length : 0;
      const idHit = ids.some((id) => String(c.text).toUpperCase().includes(id) || String(c.docId).toUpperCase() === id) ? 1 : 0;
      const typeHit = intentTypes.length ? (intentTypes.indexOf(c.type) >= 0 ? 1 - intentTypes.indexOf(c.type) / (intentTypes.length * 2) : 0) : 0.5;
      const graph = c.sources?.graph ? 1 / (1 + (c.sources.graph.hops ?? 1)) : 0;
      const score = 0.32 * coverage + 0.12 * proximity + 0.08 * headHit + 0.12 * idHit + 0.1 * typeHit + 0.06 * (c.trust ?? 0.6) + 0.08 * (c.fusedNorm ?? 0) + 0.12 * graph;
      return { ...c, rerankScore: Math.round(score * 1000) / 1000 };
    })
    .sort((a, b) => b.rerankScore - a.rerankScore);
  return { results, provider: 'lexical-cross' };
}

const shingles = (text, n = 5) => {
  const w = tokenize(text, { keepStop: true });
  const s = new Set();
  for (let i = 0; i + n <= w.length; i++) s.add(w.slice(i, i + n).join(' '));
  if (!s.size && w.length) s.add(w.join(' '));
  return s;
};
const jaccard = (a, b) => {
  let i = 0;
  for (const x of a) if (b.has(x)) i++;
  return i / (a.size + b.size - i || 1);
};
const ALWAYS = /\b(AC\d+|[A-Z][A-Z0-9]+-\d+|CVE-\d{4}-\d+)\b|^#|test\.step\(|expect\(|\btest\(|Root cause|Resolution|Signature|Given|When|Then|must|should|error/i;

export function extractive(text, query, keepRatio = 0.6) {
  const q = new Set(tokenize(query));
  const units = String(text)
    .split(/\n|(?<=[.!?])\s+(?=[A-Z])/)
    .map((s) => s.trimEnd())
    .filter((s) => s.trim());
  if (units.length <= 3) return text;
  const scored = units.map((u, i) => {
    const t = tokenize(u);
    const overlap = t.filter((x) => q.has(x)).length / (t.length || 1);
    return { i, u, s: overlap + (ALWAYS.test(u) ? 0.5 : 0) + (i === 0 ? 0.6 : 0) };
  });
  const keep = Math.max(3, Math.ceil(units.length * keepRatio));
  const chosen = new Set([...scored].sort((a, b) => b.s - a.s).slice(0, keep).map((x) => x.i));
  let out = '';
  let gap = false;
  for (const x of scored) {
    if (chosen.has(x.i)) {
      out += (gap ? '…\n' : '') + x.u + '\n';
      gap = false;
    } else gap = true;
  }
  return out.trim();
}

export function compress(items, query, { budgetTokens = 2400, sentenceKeepRatio = 0.6, dedupeThreshold = 0.8, enabled = true } = {}) {
  const tokensIn = items.reduce((a, x) => a + estimateTokens(x.text), 0);
  if (!enabled) return { items, dropped: [], tokensIn, tokensOut: tokensIn, ratio: 1 };
  const kept = [];
  const dropped = [];
  const sigs = [];
  let used = 0;
  for (const it of items) {
    const sig = shingles(it.text);
    const dup = sigs.findIndex((s) => jaccard(s, sig) >= dedupeThreshold);
    if (dup >= 0) {
      dropped.push({ id: it.id, reason: `near-duplicate of ${kept[dup].id}` });
      continue;
    }
    let text = extractive(it.text, query, sentenceKeepRatio);
    let tok = estimateTokens(text);
    if (used + tok > budgetTokens) {
      const room = budgetTokens - used;
      if (room < 60) {
        dropped.push({ id: it.id, reason: 'token budget' });
        continue;
      }
      text = text.slice(0, room * 4) + ' …';
      tok = estimateTokens(text);
    }
    used += tok;
    sigs.push(sig);
    kept.push({ ...it, text, compressed: text.length < it.text.length });
  }
  return { items: kept, dropped, tokensIn, tokensOut: used, ratio: tokensIn ? Math.round((used / tokensIn) * 100) / 100 : 1 };
}
