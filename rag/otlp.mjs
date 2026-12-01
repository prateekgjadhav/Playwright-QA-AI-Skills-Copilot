// Metadata-only AI-Ops JSONL logging + OpenTelemetry OTLP/HTTP span exporter (Azure Monitor / OTLP compatible).
import { randomBytes } from 'node:crypto';
import { existsSync, statSync, renameSync } from 'node:fs';
import { appendJsonl, sha256, nowIso, estimateTokens } from './util.mjs';

const SCALAR = (v) => ['string', 'number', 'boolean'].includes(typeof v);
const attr = (key, v) => ({
  key,
  value:
    typeof v === 'number'
      ? Number.isInteger(v)
        ? { intValue: String(v) }
        : { doubleValue: v }
      : typeof v === 'boolean'
        ? { boolValue: v }
        : { stringValue: String(v) },
});
const CONTENT_KEYS = /^(query|text|content|prompt|completion|answer|title|body)$/i;

export function toSpan(event, data = {}, { now = Date.now(), traceId = process.env.QA_TRACE_ID } = {}) {
  const durMs = Number(data.totalMs ?? data.latency?.totalMs ?? 0) || 0;
  const end = BigInt(now) * 1000000n;
  const start = end - BigInt(Math.round(durMs * 1e6));
  const attributes = [
    attr('gen_ai.operation.name', 'execute_tool'),
    attr('gen_ai.tool.name', `qa-knowledge.${event}`),
    attr('qa.skill.name', data.skill ?? process.env.QA_SKILL ?? 'knowledge-and-azure-ai-ops'),
    attr('qa.data_class', data.dataClass ?? 'internal'),
  ];
  if (data.tokens != null) attributes.push(attr('gen_ai.usage.output_tokens', Number(data.tokens) || 0));
  for (const [k, v] of Object.entries(data)) {
    if (!SCALAR(v) || CONTENT_KEYS.test(k) || ['skill', 'dataClass', 'tokens'].includes(k)) continue;
    attributes.push(attr(`qa.${k.replace(/[^\w.]/g, '_')}`, v));
  }
  return {
    traceId: /^[0-9a-f]{32}$/.test(traceId ?? '') ? traceId : randomBytes(16).toString('hex'),
    spanId: randomBytes(8).toString('hex'),
    name: `execute_tool qa-knowledge.${event}`,
    kind: 1,
    startTimeUnixNano: String(start),
    endTimeUnixNano: String(end),
    attributes,
  };
}

export function toPayload(spans, service = 'qa-knowledge') {
  return {
    resourceSpans: [
      {
        resource: { attributes: [attr('service.name', service)] },
        scopeSpans: [{ scope: { name: 'enterprise-playwright-ai-skills-microsoft' }, spans }],
      },
    ],
  };
}

export function exportEvent(cfg, event, data) {
  const endpoint = cfg.qa?.telemetry?.otlpEndpoint;
  if (!endpoint || typeof fetch !== 'function') return;
  const url = `${String(endpoint).replace(/\/$/, '')}/v1/traces`;
  const headers = { 'content-type': 'application/json' };
  if (process.env.OTEL_EXPORTER_OTLP_HEADERS) {
    for (const kv of process.env.OTEL_EXPORTER_OTLP_HEADERS.split(',')) {
      const [k, ...v] = kv.split('=');
      if (k && v.length) headers[k.trim()] = v.join('=').trim();
    }
  }
  fetch(url, { method: 'POST', headers, body: JSON.stringify(toPayload([toSpan(event, data)])) }).catch(() => {});
}

export function logEvent(cfg, event, data = {}) {
  exportEvent(cfg, event, data);
  const tel = cfg.rag.telemetry ?? {};
  if (tel.enabled === false || !tel.aiOpsLog) return;
  try {
    const max = tel.maxBytes ?? 10 * 1024 * 1024;
    if (existsSync(cfg.paths.aiOps) && statSync(cfg.paths.aiOps).size >= max) {
      renameSync(cfg.paths.aiOps, cfg.paths.aiOps + '.1');
    }
    appendJsonl(cfg.paths.aiOps, { at: nowIso(), event, ...data });
  } catch {
    // telemetry never breaks a run
  }
}

export const queryHash = (q) => sha256(String(q)).slice(0, 12);
export function costOf(cfg, tokens) {
  return Math.round((tokens / 1000) * cfg.rag.telemetry.costPer1kTokensUsd * 10000) / 10000;
}
export function timer() {
  const t0 = performance.now();
  const marks = {};
  let last = t0;
  return {
    mark(name) {
      const n = performance.now();
      marks[name] = Math.round((n - last) * 10) / 10;
      last = n;
    },
    done() {
      return { ...marks, totalMs: Math.round((performance.now() - t0) * 10) / 10 };
    },
  };
}
export { estimateTokens };
