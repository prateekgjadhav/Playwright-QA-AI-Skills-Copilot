// Session memory + staged project/team memory with approval enforcement.
import { join, resolve, sep } from 'node:path';
import { existsSync, readdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { appendJsonl, readJsonl, ensureDir, sha256, nowIso, readJson } from './util.mjs';
import { redact, scanInjection } from './security.mjs';

export const KINDS = {
  project: ['patterns', 'defects', 'architectural-decisions'],
  team: ['best-practices', 'migration-patterns', 'security-findings'],
};

export class SessionMemory {
  constructor() {
    this.sessions = new Map();
  }
  get(id = 'default') {
    if (!this.sessions.has(id)) this.sessions.set(id, { queries: [], served: new Set() });
    return this.sessions.get(id);
  }
  remember(id, query, chunkIds) {
    const s = this.get(id);
    s.queries.push({ query, at: nowIso() });
    chunkIds.forEach((c) => s.served.add(c));
    if (s.queries.length > 50) s.queries.shift();
  }
  alreadyServed(id, chunkId) {
    return this.get(id).served.has(chunkId);
  }
}

export function listMemory(cfg, { scope = null, kind = null } = {}) {
  const out = [];
  for (const sc of scope ? [scope] : Object.keys(KINDS)) {
    for (const k of kind ? [kind] : KINDS[sc]) {
      for (const e of readJsonl(join(cfg.paths.memory, sc, `${k}.jsonl`))) out.push({ ...e, scope: sc, kind: k });
    }
  }
  const stale = cfg.rag.memory.staleAfterDays * 86400000;
  return out.map((e) => ({ ...e, stale: Date.now() - Date.parse(e.createdAt ?? 0) > stale }));
}

export function memoryDocs(cfg) {
  return listMemory(cfg).map((e) => ({
    id: e.id,
    type: `memory-${e.scope}`,
    collection: `memory-${e.scope}`,
    format: 'markdown',
    title: e.title,
    text: `${e.title}\n\n${e.content}\n\nEvidence: ${(e.evidence ?? []).join(', ')}`,
    meta: { kind: e.kind, tags: e.tags ?? [], status: 'approved', stale: e.stale },
    acl: e.acl ?? null,
    links: (e.evidence ?? []).map((t) => ({ rel: 'evidenced-by', target: t })),
    provenance: { path: `${cfg.rag.memory.dir}/${e.scope}/${e.kind}.jsonl`, sha256: sha256(e.content), ingestedAt: nowIso(), updatedAt: e.createdAt },
  }));
}

export function proposeMemory(cfg, { scope, kind, title, content, evidence = [], tags = [], author = 'agent', acl = null }) {
  if (!KINDS[scope]) return { ok: false, error: `scope must be one of ${Object.keys(KINDS).join(', ')}` };
  if (!KINDS[scope].includes(kind)) return { ok: false, error: `kind for ${scope} must be one of ${KINDS[scope].join(', ')}` };
  if (!title || !content || String(content).length < 20) return { ok: false, error: 'title and content (>= 20 chars) are required' };
  if (!evidence.length) return { ok: false, error: 'memory must cite evidence ids or file paths' };
  const inj = scanInjection(`${title}\n${content}`);
  if (inj.flagged) return { ok: false, error: `rejected: instruction-like content (${inj.categories.join(', ')})` };
  const red = redact(content, { allowDomains: cfg.rag.security.allowDomains });
  const entry = {
    id: `mem-${sha256(scope + kind + title + red.text).slice(0, 12)}`,
    title: String(title).slice(0, 160),
    content: red.text,
    evidence,
    tags,
    author,
    acl,
    createdAt: nowIso(),
    redactions: red.total,
  };
  const existing = listMemory(cfg, { scope, kind }).find((e) => e.id === entry.id);
  if (existing) return { ok: true, status: 'duplicate', id: entry.id };
  const dir = ensureDir(join(cfg.paths.memory, 'pending'));
  writeFileSync(join(dir, `${entry.id}.json`), JSON.stringify({ scope, kind, entry }, null, 2));
  return { ok: true, status: 'pending-approval', id: entry.id, redactions: red.total };
}

export function listPending(cfg) {
  const dir = join(cfg.paths.memory, 'pending');
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .map((f) => JSON.parse(readFileSync(join(dir, f), 'utf8')));
}

const MEM_ID = /^mem-[0-9a-f]{12}$/;

export function approveMemory(cfg, id, approver, approvalPath = null) {
  if (!MEM_ID.test(String(id))) return { ok: false, error: `not a memory id: ${id}` };
  const p = join(cfg.paths.memory, 'pending', `${id}.json`);
  if (!existsSync(p)) return { ok: false, error: `no pending memory ${id}` };
  if (!approver) return { ok: false, error: 'approval needs a named approver (--by <identity>)' };
  if (!approvalPath) return { ok: false, error: 'approval needs an approval record (--approval governance/approvals/<id>.json)' };
  const approvalsDir = resolve(cfg.root, 'governance', 'approvals');
  const absApproval = resolve(cfg.root, approvalPath);
  if (!absApproval.startsWith(approvalsDir + sep)) return { ok: false, error: 'approval record must live under governance/approvals/' };
  if (!existsSync(absApproval)) return { ok: false, error: `no approval record at ${approvalPath}` };
  const { scope, kind, entry } = JSON.parse(readFileSync(p, 'utf8'));
  if (entry.author && entry.author === approver) return { ok: false, error: 'self-approval is refused' };
  appendJsonl(join(cfg.paths.memory, scope, `${kind}.jsonl`), {
    ...entry,
    approvedBy: approver,
    approvedAt: nowIso(),
    approvalRecord: approvalPath,
    approvalDigest: sha256(readFileSync(absApproval)),
  });
  rmSync(p);
  return { ok: true, id, scope, kind };
}

export function rejectMemory(cfg, id) {
  if (!MEM_ID.test(String(id))) return { ok: false, error: `not a memory id: ${id}` };
  const p = join(cfg.paths.memory, 'pending', `${id}.json`);
  if (!existsSync(p)) return { ok: false, error: `no pending memory ${id}` };
  rmSync(p);
  return { ok: true, id };
}

const repPath = (cfg) => join(cfg.paths.memory, 'reputation.json');
export const readReputation = (cfg) => readJson(repPath(cfg), {}) ?? {};
export function recordFeedback(cfg, docId, helpful) {
  const rep = readReputation(cfg);
  const r = (rep[docId] ??= { helpful: 0, unhelpful: 0 });
  if (helpful) r.helpful++;
  else r.unhelpful++;
  ensureDir(cfg.paths.memory);
  writeFileSync(repPath(cfg), JSON.stringify(rep, null, 2));
  return { docId, ...r };
}
