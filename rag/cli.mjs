#!/usr/bin/env node
// CLI twin of the qa-knowledge MCP server.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadConfig } from './config.mjs';
import { ensureDir, appendJsonl, nowIso } from './util.mjs';
import { ingest, status } from './ingest.mjs';
import { search, retrieveContext, getState, visibleGraph, planQuery, scenarioBrief, briefMarkdown } from './pipeline.mjs';
import { trace, coverage, impact } from './graph.mjs';
import { scoreSpecs, runBenchmark } from './evals.mjs';
import { scanInjection, validateOutput, redact } from './security.mjs';
import { listMemory, listPending, proposeMemory, approveMemory, rejectMemory, recordFeedback } from './memory.mjs';

const argv = process.argv.slice(2);
const opt = (name, def = null) => {
  const i = argv.indexOf(`--${name}`);
  return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : def;
};
const flag = (name) => argv.includes(`--${name}`);
const positional = argv.filter((a, i) => !a.startsWith('--') && !(i > 0 && argv[i - 1].startsWith('--') && !['json', 'md', 'write', 'helpful', 'unhelpful', 'strict'].includes(argv[i - 1].slice(2))));
const [cmd, ...args] = positional;
const cfg = loadConfig(opt('root', process.cwd()));
const out = (obj, human) => console.log(flag('json') || !human ? JSON.stringify(obj, null, 2) : human(obj));
const list = (s) => (s ? s.split(',').map((x) => x.trim()).filter(Boolean) : null);
const resultsDir = () => ensureDir(join(cfg.root, 'evals/results'));

async function main() {
  switch (cmd) {
    case 'ingest':
      return out(await ingest(cfg), (s) => `ingested ${s.docs} docs -> ${s.chunks} chunks, graph ${s.nodes} nodes/${s.edges} edges (${s.timings.totalMs} ms)`);
    case 'status':
      return out(status(cfg), (x) => x.error ?? `${x.advice} (${x.docs} docs, ${x.chunks} chunks, ${x.embedder.id})`);
    case 'search':
      return out(await search(cfg, args.join(' '), { collections: list(opt('collections')), k: Number(opt('k', 0)) || null }), (r) => r.results.map((h, i) => `${i + 1}. [${h.cite}] ${h.title} (${h.score})`).join('\n') || 'no results');
    case 'plan':
      return out(planQuery(args.join(' '), getState(cfg).known, cfg));
    case 'context':
      return out(await retrieveContext(cfg, args.join(' '), { intent: opt('intent'), budgetTokens: Number(opt('budget', 0)) || null }), (c) => `${c.plan.intent}: ${c.items.length} items (${c.stats.tokensOut} tokens)\n` + c.items.map((i) => `- [ctx:${i.cite}] ${i.title}`).join('\n'));
    case 'scenarios': {
      const b = await scenarioBrief(cfg, { requirement: args[0] ?? null, query: opt('query') });
      return flag('md') ? console.log(briefMarkdown(b)) : out(b, () => briefMarkdown(b));
    }
    case 'trace':
      return out(trace(visibleGraph(cfg, getState(cfg)), args[0], { depth: Number(opt('depth', 2)), rels: list(opt('rels')) }));
    case 'coverage':
      return out(coverage(visibleGraph(cfg, getState(cfg)), { requirement: opt('requirement'), feature: opt('feature') }));
    case 'impact':
      return out(impact(visibleGraph(cfg, getState(cfg)), args));
    case 'kpi': {
      let graph = null;
      try {
        graph = getState(cfg).graph;
      } catch {
        // optional
      }
      const r = scoreSpecs(cfg, args, graph);
      if (flag('write')) {
        writeFileSync(join(resultsDir(), 'kpis.json'), JSON.stringify({ at: nowIso(), ...r.metrics, counts: r.counts }, null, 2));
        appendJsonl(join(resultsDir(), 'history.jsonl'), { at: nowIso(), kind: 'kpis', ...r.metrics });
      }
      return out(r);
    }
    case 'bench': {
      const r = await runBenchmark(cfg, { goldens: opt('goldens', join(cfg.root, 'evals/goldens/retrieval.jsonl')), scenarioGoldens: opt('scenarios', join(cfg.root, 'evals/goldens/scenarios.jsonl')), k: Number(opt('k', 5)) });
      if (flag('write')) {
        writeFileSync(join(resultsDir(), 'retrieval.json'), JSON.stringify({ at: nowIso(), ...r }, null, 2));
        appendJsonl(join(resultsDir(), 'history.jsonl'), { at: nowIso(), kind: 'retrieval', ...r.context, intentAccuracy: r.intentAccuracy, scenarioAccuracy: r.scenarios?.accuracy ?? null });
      }
      return out(r);
    }
    case 'guard': {
      const text = readFileSync(args[1], 'utf8');
      if (args[0] === 'scan') return out({ injection: scanInjection(text), redaction: redact(text, { allowDomains: cfg.rag.security.allowDomains }).counts });
      if (args[0] === 'check-output') {
        const v = validateOutput(text, { contextIds: list(opt('context')) ?? [], protectedHosts: cfg.productionHosts, allowDomains: cfg.rag.security.allowDomains });
        out(v);
        if (!v.ok) process.exitCode = 1;
        return;
      }
      throw new Error('guard scan <file> | guard check-output <file>');
    }
    case 'memory': {
      const sub = args[0];
      if (sub === 'list') return out(listMemory(cfg, { scope: opt('scope'), kind: opt('kind') }));
      if (sub === 'pending') return out(listPending(cfg));
      if (sub === 'write') return out(proposeMemory(cfg, { scope: opt('scope'), kind: opt('kind'), title: opt('title'), content: opt('content'), evidence: list(opt('evidence')) ?? [], tags: list(opt('tags')) ?? [], author: opt('by', 'cli') }));
      if (sub === 'approve') {
        const r = approveMemory(cfg, args[1], opt('by'), opt('approval'));
        out(r);
        if (!r.ok) process.exitCode = 1;
        return;
      }
      if (sub === 'reject') return out(rejectMemory(cfg, args[1]));
      if (sub === 'feedback') return out(recordFeedback(cfg, args[1], !flag('unhelpful')));
      throw new Error('memory list|pending|write|approve|reject|feedback');
    }
    default:
      console.log('Usage: node rag/cli.mjs <ingest|status|search|plan|context|scenarios|trace|coverage|impact|kpi|bench|guard|memory>');
      if (cmd) process.exitCode = 64;
  }
}

main().catch((e) => {
  console.error(`rag: ${e.message}`);
  process.exit(1);
});
