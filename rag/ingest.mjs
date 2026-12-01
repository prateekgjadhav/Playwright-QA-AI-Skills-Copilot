// Document loaders, semantic parent-child chunking, incremental ingestion, and index staleness checks.
import { readFileSync, statSync, existsSync } from 'node:fs';
import { join, basename, extname } from 'node:path';
import { spawnSync } from 'node:child_process';
import { findFiles, sha256, nowIso, globToRegExp, ensureDir, estimateTokens, parseFrontMatter, extractTickets, splitCamel } from './util.mjs';
import { createEmbedder, embedAll } from './embedder.mjs';
import { buildGraph } from './graph.mjs';
import { redact, scanInjection, sanitizeInput, trustScore, aclForPath, saveIndex, loadIndex, saveCache, loadCache } from './security.mjs';
import { memoryDocs, readReputation } from './memory.mjs';
import { logEvent, timer } from './otlp.mjs';

const PRIORITY = /^@P[0-3]$/;
const NON_FEATURE = new Set(['@smoke', '@regression', '@api', '@security', '@visual', '@a11y', '@perf', '@mobile', '@flaky', '@quarantine']);
const asList = (v) => (v == null ? [] : Array.isArray(v) ? v : String(v).split(/\s*,\s*/)).map(String).filter(Boolean);
const titleFrom = (body, fallback) => /^#\s+(.+)$/m.exec(body)?.[1].trim() ?? fallback;

export function extractAcceptanceCriteria(body) {
  const acs = [];
  for (const m of body.matchAll(/^\s*(?:[-*]|\d+[.)])?\s*\**(AC\d+)\**\s*[:.)\-–]\s*(.+)$/gim)) {
    acs.push({ id: m[1].toUpperCase(), text: m[2].trim() });
  }
  if (acs.length) return acs;
  const sec = /^#{1,4}\s*acceptance criteria\s*$([\s\S]*?)(?=^#{1,4}\s|$(?![\s\S]))/im.exec(body);
  if (sec) {
    let n = 0;
    for (const m of sec[1].matchAll(/^\s*(?:[-*]|\d+[.)])\s+(.+)$/gm)) acs.push({ id: `AC${++n}`, text: m[1].trim() });
  }
  return acs;
}

export function parseSpec(path, src) {
  const tests = [];
  const re = /\btest(?:\.(?:only|skip|fixme|fail|slow))?\(\s*(['"`])(.*?)\1\s*,\s*(\{[\s\S]*?\})?\s*,?\s*async\s*\(\s*\{([^}]*)\}/g;
  for (const m of src.matchAll(re)) {
    const details = m[3] ?? '';
    const tags = [...details.matchAll(/['"`](@[\w-]+)['"`]/g)].map((x) => x[1]);
    const reqText = [...details.matchAll(/description:\s*['"`]([^'"`]+)['"`]/g)].map((x) => x[1]).join(' ') + ' ' + m[2];
    const requirements = extractTickets(reqText);
    const acs = [...reqText.matchAll(/\b([A-Z][A-Z0-9]+-\d+)\s*[#/ ]\s*(AC\d+)\b/gi)].map((x) => `${x[1]}#${x[2].toUpperCase()}`);
    const fixtures = m[4].split(',').map((s) => s.trim().split(/[:\s]/)[0]).filter(Boolean);
    const line = src.slice(0, m.index).split('\n').length;
    tests.push({
      id: `test:${path.replace(/\.sample$/, '')}::${m[2]}`,
      title: m[2],
      line,
      tags,
      fixtures,
      priority: tags.find((t) => PRIORITY.test(t)) ?? null,
      feature: tags.find((t) => !PRIORITY.test(t) && !NON_FEATURE.has(t))?.slice(1) ?? null,
      requirements,
      acs,
    });
  }
  return tests;
}

export function parseClass(src) {
  const cls = /export\s+(?:default\s+)?class\s+(\w+)/.exec(src)?.[1] ?? null;
  const route = /readonly\s+path\s*(?::\s*string)?\s*=\s*['"`]([^'"`]+)['"`]/.exec(src)?.[1] ?? null;
  const methods = [...src.matchAll(/^\s*(?:public\s+)?(?:async\s+)?([a-z]\w*)\s*\([^)]*\)\s*(?::\s*[^{]+)?\{/gm)]
    .map((m) => m[1])
    .filter((n) => !['constructor', 'if', 'for', 'while', 'switch', 'catch'].includes(n));
  const locators = [...src.matchAll(/readonly\s+(\w+)\s*(?::\s*Locator)?\s*[=;]/g)].map((m) => m[1]).filter((n) => n !== 'path');
  const ctorLocators = [...src.matchAll(/this\.(\w+)\s*=\s*(?:page|this\.page|root)\./g)].map((m) => m[1]);
  return { cls, route, methods: [...new Set(methods)], members: [...new Set([...locators, ...ctorLocators])] };
}

export function parseExecutions(json) {
  const runs = [];
  if (Array.isArray(json)) return json;
  const started = json?.stats?.startTime ?? null;
  const visit = (suite, file) => {
    const f = suite.file ?? file;
    for (const spec of suite.specs ?? []) {
      for (const t of spec.tests ?? []) {
        const results = t.results ?? [];
        const status = t.status === 'expected' ? 'passed' : t.status === 'unexpected' ? 'failed' : t.status ?? results.at(-1)?.status;
        const err = results.map((r) => r.error?.message ?? r.errors?.[0]?.message).find(Boolean) ?? null;
        runs.push({
          file: spec.file ?? f,
          title: spec.title,
          status,
          retries: Math.max(0, results.length - 1),
          durationMs: results.reduce((a, r) => a + (r.duration ?? 0), 0),
          date: started,
          error: err ? String(err).split('\n')[0].slice(0, 300) : null,
        });
      }
    }
    for (const s of suite.suites ?? []) visit(s, f);
  };
  for (const s of json?.suites ?? []) visit(s, s.file);
  return runs;
}

export function loadFile(path, raw, { type, collection }) {
  const key = path.replace(/\.sample$/, '');
  const ext = extname(key);
  if (type === 'test' || /\.spec\.[jt]sx?$/.test(key)) {
    const tests = parseSpec(path, raw);
    const describe = /test\.describe(?:\.\w+)?\(\s*(['"`])(.*?)\1/.exec(raw)?.[2];
    return [{ id: `spec:${key}`, type: 'test', collection, format: 'code', title: describe ?? basename(path), text: raw, meta: { tests, feature: tests.find((t) => t.feature)?.feature ?? null }, acl: null, links: [] }];
  }
  if (type === 'page' || type === 'module') {
    const { cls, route, methods, members } = parseClass(raw);
    const name = cls ?? basename(path).replace(/\..*$/, '');
    const fixture = name[0].toLowerCase() + name.slice(1);
    return [{ id: `${type}:${name}`, type, collection, format: 'code', title: `${name} (${splitCamel(name).toLowerCase()})`, text: `${name}${route ? ` route ${route}` : ''}\nmethods: ${methods.join(', ')}\nmembers: ${members.join(', ')}\n\n${raw}`, meta: { className: name, fixture, route, methods, members }, acl: null, links: [] }];
  }
  if (type === 'execution') {
    const runs = parseExecutions(JSON.parse(raw));
    const lines = runs.map((r) => `${String(r.status).toUpperCase()} ${r.file} › ${r.title}${r.error ? ` — ${r.error}` : ''}`);
    return [{ id: `execution:${key}`, type: 'execution', collection, format: 'records', title: `Test results ${basename(path)}`, text: lines.join('\n'), meta: { runs }, acl: null, links: [] }];
  }
  if (ext === '.json' || ext === '.jsonl') {
    const t = raw.trim();
    const records = key.endsWith('.jsonl') ? t.split('\n').filter(Boolean).map((l) => JSON.parse(l)) : (() => { const j = JSON.parse(t); return Array.isArray(j) ? j : j.items ?? j.findings ?? j.defects ?? [j]; })();
    return records.map((r, i) => {
      const id = String(r.id ?? r.key ?? `${type}:${basename(path)}:${i}`);
      const requirements = asList(r.requirements ?? r.requirement);
      const tests = asList(r.tests ?? r.test);
      const links = [
        ...requirements.map((x) => ({ rel: 'affects', target: x })),
        ...tests.map((x) => ({ rel: 'affects', target: x })),
        ...asList(r.defects ?? r.defect).map((x) => ({ rel: type === 'rca' ? 'explains' : 'relates', target: x })),
        ...(r.rca ? [{ rel: 'explained-by', target: r.rca }] : []),
      ];
      const text = [r.title ?? r.summary, r.description, r.rootCause && `Root cause: ${r.rootCause}`, r.resolution && `Resolution: ${r.resolution}`, r.signature && `Signature: ${r.signature}`].filter(Boolean).join('\n');
      return { id, type, collection, format: 'record', title: r.title ?? r.summary ?? id, text, meta: { status: r.status ?? null, severity: r.severity ?? null, signature: r.signature ?? null, requirements, tests, rootCause: r.rootCause ?? null, route: r.route ?? null, date: r.date ?? r.created ?? null }, acl: r.acl ? asList(r.acl) : null, links };
    });
  }
  if (ext === '.md' || ext === '.markdown' || ext === '.txt') {
    const { data, body } = parseFrontMatter(raw);
    const fileKey = basename(key, ext);
    const ticket = extractTickets(fileKey)[0];
    const id = String(data.id ?? ticket ?? `${type}:${fileKey}`);
    const meta = { priority: data.priority ?? null, status: data.status ?? null, feature: data.feature ?? null, parent: data.parent ?? null, requirements: asList(data.requirements ?? data.requirement), defects: asList(data.defects ?? data.defect), tests: asList(data.tests), relates: asList(data.relates), rootCause: data.rootCause ?? null, signature: data.signature ?? null };
    if (type === 'requirement') meta.acceptanceCriteria = extractAcceptanceCriteria(body);
    const links = [];
    for (const r of meta.requirements) links.push({ rel: type === 'defect' ? 'affects' : 'relates', target: r });
    for (const d of meta.defects) links.push({ rel: type === 'rca' ? 'explains' : 'relates', target: d });
    for (const t of meta.tests) links.push({ rel: type === 'defect' ? 'affects' : 'relates', target: t });
    for (const t of extractTickets(body)) if (t !== id && !links.some((l) => l.target === t)) links.push({ rel: 'mentions', target: t });
    return [{ id, type, collection, format: 'markdown', title: data.title ?? titleFrom(body, id), text: body, meta, acl: data.acl ? asList(data.acl) : null, links }];
  }
  return [{ id: `${type}:${key}`, type, collection, format: 'text', title: basename(key), text: raw, meta: {}, acl: null, links: [] }];
}

const ACL_MARK = /<!--\s*acl:\s*([^>]+?)\s*-->/i;

export function chunkDocument(doc, { maxTokens = 350, overlapTokens = 40 } = {}) {
  const pieces =
    doc.format === 'markdown'
      ? (() => {
          const sections = [];
          let cur = { heading: null, lines: [] };
          for (const line of doc.text.split('\n')) {
            const h = /^(#{1,3})\s+(.*)$/.exec(line);
            if (h) {
              if (cur.lines.join('').trim()) sections.push(cur);
              cur = { heading: h[2].trim(), lines: [] };
            } else cur.lines.push(line);
          }
          if (cur.lines.join('').trim()) sections.push(cur);
          return sections.map((s) => ({ heading: s.heading, text: s.lines.join('\n').trim() }));
        })()
      : [{ heading: null, text: doc.text }];

  const chunks = [];
  for (const p of pieces) {
    const aclMark = ACL_MARK.exec(p.text);
    const chunkAcl = aclMark ? aclMark[1].split(',').map((s) => s.trim()) : null;
    const text = p.text.replace(ACL_MARK, '').trim();
    if (!text) continue;
    const parts = estimateTokens(text) <= maxTokens ? [text] : text.match(new RegExp(`[\\s\\S]{1,${maxTokens * 4}}(?:\\n|$)`, 'g')) ?? [text];
    for (const part of parts) {
      chunks.push({
        id: `${doc.id}#${chunks.length}`,
        docId: doc.id,
        parentId: doc.id,
        heading: p.heading,
        text: p.heading ? `${p.heading}\n${part}` : part,
        acl: chunkAcl ?? doc.acl,
        tokens: estimateTokens(part),
      });
    }
  }
  return chunks;
}

export function parentSummary(doc, maxChars = 420) {
  const firstPara = String(doc.text).replace(/^#.*$/m, '').trim().split(/\n{2,}/)[0] ?? '';
  return `${doc.title}: ${firstPara.slice(0, maxChars)}`;
}

const gitHead = (root) => {
  const r = spawnSync('git', ['-C', root, 'rev-parse', 'HEAD'], { encoding: 'utf8' });
  return r.status === 0 ? r.stdout.trim() : null;
};

export async function ingest(cfg) {
  const t = timer();
  const { root, rag } = cfg;
  const previous = (() => {
    try {
      return loadIndex(cfg);
    } catch {
      return null;
    }
  })();
  const commit = gitHead(root);
  const docs = [];
  const errors = [];
  for (const src of rag.sources) {
    for (const rel of findFiles(root, src.include, [...(rag.exclude ?? []), ...(src.exclude ?? [])])) {
      try {
        const raw = readFileSync(join(root, rel), 'utf8');
        const mtime = statSync(join(root, rel)).mtime.toISOString();
        for (const d of loadFile(rel, raw, src)) {
          d.provenance = { path: rel, sha256: sha256(raw), commit, ingestedAt: nowIso(), updatedAt: d.meta?.date ?? mtime };
          docs.push(d);
        }
      } catch (e) {
        errors.push({ path: rel, error: e.message });
      }
    }
  }
  if (rag.memory.enabled) docs.push(...memoryDocs(cfg));
  t.mark('load');

  const reputation = readReputation(cfg);
  const sec = rag.security;
  let redactions = 0;
  let flagged = 0;
  for (const d of docs) {
    d.text = sanitizeInput(d.text).text;
    if (sec.redactPII) {
      const r = redact(d.text, { allowDomains: sec.allowDomains });
      d.text = r.text;
      redactions += r.total;
      d.security = { redactions: r.counts };
    }
    if (sec.injectionScan) {
      const inj = scanInjection(d.text);
      d.security = { ...(d.security ?? {}), injection: inj.flagged ? { flagged: true, score: inj.score, categories: inj.categories } : { flagged: false } };
      if (inj.flagged) flagged++;
    }
    d.quarantined = Boolean(sec.quarantineFlagged && d.security?.injection?.flagged);
    d.acl = d.acl ?? aclForPath(d.provenance.path, sec.acl.rules, globToRegExp) ?? ['*'];
    d.trust = trustScore(d, { halfLifeDays: sec.freshnessHalfLifeDays, reputation });
  }
  t.mark('secure');

  const chunks = [];
  for (const d of docs) {
    for (const c of chunkDocument(d, rag.chunking)) {
      chunks.push({ ...c, collection: d.collection, type: d.type, title: d.title, trust: d.trust, quarantined: d.quarantined, acl: c.acl ?? d.acl });
    }
  }
  t.mark('chunk');

  const embedder = createEmbedder(cfg);
  const cache = loadCache(cfg);
  const { vectors, reused } = await embedAll(embedder, chunks.map((c) => c.text), cache, rag.embeddings.batchSize);
  chunks.forEach((c, i) => {
    c.vector = vectors[i];
  });
  ensureDir(join(root, rag.indexDir));
  saveCache(cfg, cache);
  t.mark('embed');

  const graph = rag.graph.enabled ? buildGraph(docs) : { nodes: {}, edges: [], adj: {} };
  t.mark('graph');

  const prevDocs = new Map((previous?.docs ?? []).map((d) => [d.id, d.provenance?.sha256]));
  const nowDocs = new Map(docs.map((d) => [d.id, d.provenance.sha256]));
  const diff = {
    added: [...nowDocs.keys()].filter((k) => !prevDocs.has(k)).length,
    changed: [...nowDocs].filter(([k, h]) => prevDocs.has(k) && prevDocs.get(k) !== h).length,
    removed: [...prevDocs.keys()].filter((k) => !nowDocs.has(k)).length,
  };
  saveIndex(cfg, { builtAt: nowIso(), commit, embedder: { id: embedder.id, dim: embedder.dim }, docs, chunks, graph: { nodes: graph.nodes, edges: graph.edges } });
  t.mark('save');

  const summary = {
    docs: docs.length,
    chunks: chunks.length,
    nodes: Object.keys(graph.nodes).length,
    edges: graph.edges.length,
    embeddingsReused: reused,
    redactions,
    injectionFlagged: flagged,
    quarantined: docs.filter((d) => d.quarantined).map((d) => d.id),
    byCollection: docs.reduce((a, d) => ({ ...a, [d.collection]: (a[d.collection] ?? 0) + 1 }), {}),
    diff,
    errors,
    encrypted: rag.security.encryption.enabled,
    timings: t.done(),
  };
  logEvent(cfg, 'ingest', { docs: summary.docs, chunks: summary.chunks, edges: summary.edges, redactions, injectionFlagged: flagged, reused, ms: summary.timings.totalMs });
  return summary;
}

export function status(cfg) {
  let index;
  try {
    index = loadIndex(cfg);
  } catch (e) {
    return { ok: false, error: e.message };
  }
  if (!index) return { ok: false, error: 'no index yet: run `node rag/cli.mjs ingest`' };
  const stale = [];
  const missing = [];
  for (const d of index.docs) {
    const p = d.provenance?.path;
    if (!p || p.startsWith(cfg.rag.memory.dir)) continue;
    const abs = join(cfg.root, p);
    if (!existsSync(abs)) {
      missing.push(p);
      continue;
    }
    if (sha256(readFileSync(abs, 'utf8')) !== d.provenance.sha256) stale.push(p);
  }
  const ageH = Math.round((Date.now() - Date.parse(index.builtAt)) / 36e5);
  return {
    ok: !stale.length && !missing.length,
    builtAt: index.builtAt,
    ageHours: ageH,
    commit: index.commit,
    embedder: index.embedder,
    docs: index.docs.length,
    chunks: index.chunks.length,
    nodes: Object.keys(index.graph.nodes).length,
    edges: index.graph.edges.length,
    quarantined: index.docs.filter((d) => d.quarantined).map((d) => d.id),
    staleSources: [...new Set(stale)],
    missingSources: [...new Set(missing)],
    advice: stale.length || missing.length ? 'sources changed: run `node rag/cli.mjs ingest`' : 'index is current',
  };
}
