// Deterministic retrieval benchmark & AI test-quality KPIs (no LLM required).
import { readFileSync, existsSync } from 'node:fs';
import { join, dirname, resolve, sep } from 'node:path';
import { findFiles, clamp, round, readJsonl } from './util.mjs';
import { parseSpec, parseClass } from './ingest.mjs';
import { search, retrieveContext, scenarioBrief } from './pipeline.mjs';

const dcg = (rels) => rels.reduce((a, r, i) => a + r / Math.log2(i + 2), 0);

export function metricsAt(rankedDocIds, relevant, k) {
  const rel = new Set(relevant);
  const uniq = [...new Set(rankedDocIds)].slice(0, k);
  const hits = uniq.filter((d) => rel.has(d)).length;
  const firstRank = uniq.findIndex((d) => rel.has(d));
  const ideal = dcg(Array.from({ length: Math.min(k, rel.size) }, () => 1));
  return {
    recall: rel.size ? hits / rel.size : 0,
    precision: uniq.length ? hits / Math.min(k, uniq.length) : 0,
    mrr: firstRank >= 0 ? 1 / (firstRank + 1) : 0,
    ndcg: ideal ? dcg(uniq.map((d) => (rel.has(d) ? 1 : 0))) / ideal : 0,
    hit: hits > 0 ? 1 : 0,
  };
}

const mean = (rows, key) => (rows.length ? round(rows.reduce((a, r) => a + r[key], 0) / rows.length) : 0);

export async function runBenchmark(cfg, { goldens, scenarioGoldens = null, k = 5 } = {}) {
  const cases = readJsonl(goldens);
  const rows = [];
  for (const c of cases) {
    const s = await search(cfg, c.query, { k: k * 2 });
    const ctx = await retrieveContext(cfg, c.query, { intent: c.intent ?? null, k: k * 2 });
    rows.push({
      id: c.id,
      query: c.query,
      intent: ctx.plan.intent,
      expectedIntent: c.intent ?? null,
      search: metricsAt(s.results.map((r) => r.docId), c.relevant, k),
      context: metricsAt(ctx.items.map((r) => r.docId), c.relevant, Math.max(k, 8)),
      missed: c.relevant.filter((r) => !ctx.items.some((i) => i.docId === r)),
    });
  }
  const agg = (mode) => ({
    [`recall@${k}`]: mean(rows.map((r) => r[mode]), 'recall'),
    [`precision@${k}`]: mean(rows.map((r) => r[mode]), 'precision'),
    mrr: mean(rows.map((r) => r[mode]), 'mrr'),
    [`ndcg@${k}`]: mean(rows.map((r) => r[mode]), 'ndcg'),
    hitRate: mean(rows.map((r) => r[mode]), 'hit'),
  });
  const intentAcc = rows.filter((r) => r.expectedIntent).length
    ? round(rows.filter((r) => r.expectedIntent && r.expectedIntent === r.intent).length / rows.filter((r) => r.expectedIntent).length)
    : null;

  let scenarios = null;
  if (scenarioGoldens && existsSync(scenarioGoldens)) {
    const sc = readJsonl(scenarioGoldens);
    const srows = [];
    for (const g of sc) {
      const b = await scenarioBrief(cfg, { requirement: g.requirement });
      const newAcs = new Set(b.scenarios.filter((s) => s.status === 'new' && s.primary).map((s) => s.ac));
      const regress = new Set(b.scenarios.filter((s) => s.category === 'regression').map((s) => s.title.split(':')[0].replace('Regression guard for ', '')));
      const cats = new Set(b.scenarios.map((s) => s.category));
      const checks = [
        ...(g.expect.uncoveredAcs ?? []).map((a) => newAcs.has(a)),
        ...(g.expect.coveredAcs ?? []).map((a) => !newAcs.has(a)),
        ...(g.expect.regressionFor ?? []).map((d) => regress.has(d)),
        ...(g.expect.categories ?? []).map((c) => cats.has(c)),
        ...(g.expect.minQuestions != null ? [b.openQuestions.length >= g.expect.minQuestions] : []),
      ];
      srows.push({ requirement: g.requirement, passed: checks.filter(Boolean).length, total: checks.length });
    }
    scenarios = { accuracy: round(srows.reduce((a, r) => a + r.passed, 0) / Math.max(1, srows.reduce((a, r) => a + r.total, 0))), cases: srows };
  }
  return { k, cases: rows.length, search: agg('search'), context: agg('context'), intentAccuracy: intentAcc, scenarios, rows };
}

const BUILTIN_FIXTURES = new Set(['page', 'context', 'browser', 'browserName', 'request', 'baseURL', 'playwright', 'contextOptions', 'launchOptions', 'testInfo', 'storageState', 'viewport', 'isMobile']);
const WEB_FIRST = /\.(toBeVisible|toBeHidden|toHaveText|toContainText|toHaveValue|toHaveValues|toHaveURL|toHaveTitle|toHaveCount|toBeEnabled|toBeDisabled|toBeChecked|toHaveAttribute|toHaveClass|toBeFocused|toHaveScreenshot|toBeAttached|toBeEditable|toBeEmpty|toHaveCSS|toHaveId|toHaveJSProperty|toHaveAccessibleName|toHaveAccessibleDescription|toHaveRole|toMatchAriaSnapshot|toBeInViewport|toBeOK)\(/g;
const LOCATOR_WEIGHTS = [['getByRole', 1], ['getByLabel', 0.95], ['getByPlaceholder', 0.85], ['getByTestId', 0.8], ['getByAltText', 0.8], ['getByTitle', 0.75], ['getByText', 0.75]];

export function repoKnowledge(cfg) {
  const fw = cfg.qa.framework ?? {};
  const pageGlobs = [`${fw.pagesDir ?? 'src/pages'}/**/*.ts`, `${fw.modulesDir ?? 'src/modules'}/**/*.ts`, 'src/components/**/*.ts'];
  const classes = new Map();
  for (const rel of findFiles(cfg.root, pageGlobs)) {
    const c = parseClass(readFileSync(join(cfg.root, rel), 'utf8'));
    if (c.cls) classes.set(c.cls, { ...c, path: rel });
  }
  const fixtures = new Map();
  for (const c of classes.values()) fixtures.set(c.cls[0].toLowerCase() + c.cls.slice(1), c.cls);
  for (const rel of findFiles(cfg.root, ['src/fixtures/**/*.ts', 'tests/fixtures/**/*.ts'])) {
    const src = readFileSync(join(cfg.root, rel), 'utf8');
    for (const m of src.matchAll(/extend<\s*\{([\s\S]*?)\}\s*>/g)) for (const f of m[1].matchAll(/(\w+)\s*:\s*(\w+)/g)) fixtures.set(f[1], classes.has(f[2]) ? f[2] : null);
    for (const m of src.matchAll(/^\s{2,4}(\w+)\s*:\s*(?:async\s*)?\(/gm)) if (!fixtures.has(m[1])) fixtures.set(m[1], null);
  }
  return { classes, fixtures };
}

function locatorScore(src) {
  const scores = [];
  for (const [fn, w] of LOCATOR_WEIGHTS) for (const _ of src.matchAll(new RegExp(`\\.${fn}\\(`, 'g'))) scores.push(w);
  for (const m of src.matchAll(/\.locator\(\s*(['"`])(.*?)\1/g)) scores.push(/^(xpath=|\(*\/\/)/.test(m[2]) ? 0 : 0.4);
  const positional = (src.match(/\.(nth|first|last)\(/g) ?? []).length;
  if (!scores.length) return null;
  return clamp(scores.reduce((a, b) => a + b, 0) / scores.length - 0.05 * positional);
}

export function scoreSpecs(cfg, files = null, graph = null) {
  const knowledge = repoKnowledge(cfg);
  const inside = (rel) => {
    const abs = resolve(cfg.root, rel);
    return abs === cfg.root || abs.startsWith(cfg.root + sep);
  };
  const list = files?.length
    ? files.filter((f) => {
        if (inside(f)) return true;
        throw new Error(`refusing to read ${f}: outside the repository`);
      })
    : findFiles(cfg.root, ['tests/**/*.spec.ts', 'tests/**/*.spec.js']);

  const specs = list.map((rel) => {
    const src = readFileSync(join(cfg.root, rel), 'utf8');
    const tests = parseSpec(rel, src);
    const starts = [...src.matchAll(/\btest(?:\.(?:only|skip|fixme|fail|slow))?\(\s*(['"`])(.*?)\1/g)];
    const bodies = starts.map((m, i) => src.slice(m.index, i + 1 < starts.length ? starts[i + 1].index : src.length));
    const imports = [...src.matchAll(/from\s+['"](\.{1,2}\/[^'"]+)['"]/g)].map((m) => m[1]);
    const badImports = imports.filter((imp) => !['', '.ts', '.js', '/index.ts', '.tsx'].some((ext) => existsSync(resolve(cfg.root, dirname(rel), imp + ext))));
    const out = tests.map((t, i) => {
      const body = bodies[i] ?? '';
      const referenced = [];
      const unresolved = [];
      for (const f of t.fixtures) {
        referenced.push(f);
        if (!BUILTIN_FIXTURES.has(f) && !knowledge.fixtures.has(f)) {
          unresolved.push(`fixture ${f}`);
          continue;
        }
        const cls = knowledge.classes.get(knowledge.fixtures.get(f));
        if (!cls) continue;
        for (const m of body.matchAll(new RegExp(`\\b${f}\\.(\\w+)`, 'g'))) {
          referenced.push(`${f}.${m[1]}`);
          if (!cls.methods.includes(m[1]) && !cls.members.includes(m[1]) && !['page', 'path', 'root', 'goto'].includes(m[1])) {
            unresolved.push(`${cls.cls}.${m[1]}`);
          }
        }
      }
      const asserts = (body.match(/\bexpect(?:\.soft)?\(/g) ?? []).length;
      const webFirst = (body.match(WEB_FIRST) ?? []).length;
      const nonWeb = (body.match(/expect\(\s*await\b/g) ?? []).length;
      const steps = (body.match(/test\.step\(/g) ?? []).length;
      const assertion = asserts ? clamp(0.5 + 0.3 * (webFirst / Math.max(1, webFirst + nonWeb)) + 0.2 * Math.min(1, asserts / Math.max(1, steps))) : 0;
      const flak = (/waitForTimeout\(/.test(body) ? 0.3 : 0) + (/networkidle/.test(body) ? 0.2 : 0) + (nonWeb ? 0.1 : 0);
      const node = graph?.nodes?.[t.id];
      const hist = node?.stats?.runs ? node.stats : null;
      const observed = hist ? (hist.flaky + hist.failed * 0.5) / hist.runs : null;
      const flakiness = observed === null ? clamp(flak) : 0.5 * clamp(flak) + 0.5 * clamp(observed);
      return {
        test: t.id,
        title: t.title,
        referenced: referenced.length,
        unresolved,
        assertion_quality: round(assertion),
        locator_quality: locatorScore(body),
        flakiness_prediction: round(flakiness),
        tags_ok: Boolean(t.priority && t.feature),
      };
    });
    return { file: rel, tests: out, badImports };
  });

  const pageLocs = [...knowledge.classes.values()].map((c) => locatorScore(readFileSync(join(cfg.root, c.path), 'utf8'))).filter((x) => x !== null);
  const tests = specs.flatMap((s) => s.tests);
  const avg = (xs) => (xs.length ? round(xs.reduce((a, b) => a + b, 0) / xs.length) : null);
  const referenced = tests.reduce((a, t) => a + t.referenced, 0) + specs.reduce((a, s) => a + s.badImports.length, 0);
  const unresolved = tests.reduce((a, t) => a + t.unresolved.length, 0) + specs.reduce((a, s) => a + s.badImports.length, 0);
  const locs = [...tests.map((t) => t.locator_quality).filter((x) => x !== null), ...pageLocs];

  return {
    metrics: {
      hallucination_rate: referenced ? round(unresolved / referenced) : 0,
      assertion_quality: avg(tests.map((t) => t.assertion_quality)),
      locator_quality: avg(locs),
      flakiness_prediction: avg(tests.map((t) => t.flakiness_prediction)),
      tag_compliance: avg(tests.map((t) => (t.tags_ok ? 1 : 0))),
    },
    counts: { files: specs.length, tests: tests.length, referenced, unresolved, pageObjects: knowledge.classes.size, fixtures: knowledge.fixtures.size },
    specs,
  };
}
