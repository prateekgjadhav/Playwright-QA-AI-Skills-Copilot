#!/usr/bin/env node
// Unified AI release gate:
//   1. Deterministic retrieval benchmark + spec hallucination/quality KPIs (zero LLM required)
//   2. Optional Microsoft Azure OpenAI / Azure AI Foundry LLM-as-judge evaluation (when AZURE_OPENAI_ENDPOINT + judgeDeployment are configured)
import { readFileSync, writeFileSync, existsSync, mkdirSync, appendFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { createAzureClient, callWithRetryAndBudget, resolveDeploymentForClass, readRoutes } from './lib/azure-llm.mjs';

const argv = process.argv.slice(2);
const root = resolve(argv.includes('--root') ? argv[argv.indexOf('--root') + 1] : '.');
const strict = argv.includes('--strict');
const readJson = (p) => {
  try {
    return JSON.parse(readFileSync(p, 'utf8'));
  } catch {
    return null;
  }
};

const qa = readJson(join(root, '.agents/qa.config.json')) ?? {};
const gates = qa.aiGates ?? {};
const dir = join(root, 'evals/results');
const required = new Set(gates.required ?? ['retrieval', 'kpis']);
const hasGoldens = existsSync(join(root, 'evals/goldens/retrieval.jsonl'));

async function runAzureJudgeIfConfigured() {
  const judgeDeployment = qa.ai?.judgeDeployment || process.env.AZURE_OPENAI_JUDGE_DEPLOYMENT;
  const endpoint = process.env[qa.ai?.endpointEnv || 'AZURE_OPENAI_ENDPOINT'];
  const llmGoldensPath = join(root, 'evals/goldens/llm.jsonl');
  if (!judgeDeployment || !endpoint || !existsSync(llmGoldensPath)) return null;

  const routesConfig = readRoutes(root, qa.ai?.routesFile ?? 'gateway/routes.json');
  const { deployment } = resolveDeploymentForClass({ dataClass: 'internal', routesConfig, requestedDeployment: judgeDeployment });
  const client = await createAzureClient({ qaConfig: qa, dataClass: 'internal', root });

  const cases = readFileSync(llmGoldensPath, 'utf8')
    .split('\n')
    .filter(Boolean)
    .map((l) => JSON.parse(l));
  if (!cases.length) return null;

  const scores = [];
  for (const c of cases) {
    const prompt = [
      'Score the QA output from 0.0 to 1.0 on groundedness and absence of hallucination.',
      `Input: ${c.input}`,
      `Context: ${JSON.stringify(c.context ?? c.retrieval_context ?? [])}`,
      `Actual Output: ${c.actual_output ?? ''}`,
      'Return JSON only: {"groundedness": number, "hallucination": number}',
    ].join('\n');
    const res = await callWithRetryAndBudget(
      () =>
        client.chat.completions.create({
          model: deployment,
          temperature: 0,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: 'You are a deterministic QA evaluation judge. Return valid JSON only.' },
            { role: 'user', content: prompt },
          ],
        }),
      { root, qaConfig: qa, skill: 'knowledge-and-azure-ai-ops', dataClass: 'internal', deployment }
    );
    const parsed = JSON.parse(res.choices?.[0]?.message?.content || '{}');
    if (typeof parsed.groundedness === 'number') scores.push(parsed);
  }
  if (!scores.length) return null;
  const avg = (k) => Math.round((scores.reduce((a, s) => a + Number(s[k] ?? 0), 0) / scores.length) * 1000) / 1000;
  return {
    averageScore: avg('groundedness'),
    groundedness: avg('groundedness'),
    hallucination: avg('hallucination'),
  };
}

const azureJudge = await runAzureJudgeIfConfigured().catch((e) => {
  console.error(`azureEval warning: ${e.message}`);
  return null;
});

const sources = {
  retrieval: () => {
    const r = readJson(join(dir, 'retrieval.json'));
    if (!r) return hasGoldens ? null : { __na: 'no evals/goldens/retrieval.jsonl yet' };
    const k = r.k ?? 5;
    return {
      [`recall@${k}`]: r.context?.[`recall@${k}`],
      'recall@5': r.context?.[`recall@${k}`],
      mrr: r.context?.mrr,
      scenarioAccuracy: r.scenarios?.accuracy ?? null,
    };
  },
  kpis: () => {
    const r = readJson(join(dir, 'kpis.json'));
    return r && r.counts?.tests === 0 ? { __na: 'no specs to score yet' } : r;
  },
  azureEval: () => azureJudge,
};

const rows = [];
for (const [group, checks] of Object.entries(gates)) {
  if (group === 'required' || !sources[group]) continue;
  const values = sources[group]();
  if (values?.__na) {
    rows.push({ group, metric: '(results)', value: null, threshold: null, status: strict && required.has(group) ? 'fail' : 'n/a', note: values.__na });
    continue;
  }
  if (!values) {
    rows.push({ group, metric: '(results)', value: null, threshold: null, status: required.has(group) ? 'fail' : 'skipped', note: `no results for ${group}` });
    continue;
  }
  for (const [metric, th] of Object.entries(checks)) {
    const v = values[metric];
    const isMax = th && typeof th === 'object';
    const limit = isMax ? th.max : th;
    if (v === undefined || v === null) {
      rows.push({ group, metric, value: null, threshold: limit, status: required.has(group) ? 'fail' : 'skipped', note: 'metric missing' });
      continue;
    }
    const ok = isMax ? v <= limit : v >= limit;
    rows.push({ group, metric, value: v, threshold: `${isMax ? '<=' : '>='} ${limit}`, status: ok ? 'pass' : 'fail' });
  }
}

const failed = rows.filter((r) => r.status === 'fail');
const decision = { at: new Date().toISOString(), decision: failed.length ? 'no-go' : 'go', failed: failed.length, rows };
mkdirSync(dir, { recursive: true });
writeFileSync(join(dir, 'gate.json'), JSON.stringify(decision, null, 2) + '\n');
appendFileSync(join(dir, 'history.jsonl'), JSON.stringify({ at: decision.at, kind: 'gate', decision: decision.decision, failed: failed.length }) + '\n');

if (argv.includes('--json')) console.log(JSON.stringify(decision, null, 2));
else {
  console.log('Microsoft AI Release Gate');
  for (const r of rows) {
    console.log(`  ${r.status.toUpperCase().padEnd(7)} ${`${r.group}.${r.metric}`.padEnd(32)} ${String(r.value ?? '—').padEnd(8)} ${r.threshold ?? ''}`);
  }
  console.log(`Decision: ${decision.decision.toUpperCase()}`);
}
process.exit(failed.length ? 1 : 0);
