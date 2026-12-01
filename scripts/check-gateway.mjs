#!/usr/bin/env node
// Validates gateway/routes.json and .agents/qa.config.json against Microsoft-only LLM and data-class rules.
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export function checkGateway(routes, qa = {}) {
  const p = [];
  if (!['azure-openai', 'azure-ai-foundry'].includes(routes.provider)) {
    p.push(`gateway provider "${routes.provider}" must be azure-openai or azure-ai-foundry`);
  }
  const r = routes.routes ?? {};
  for (const c of ['public', 'internal', 'confidential', 'restricted']) {
    if (!(c in r)) p.push(`route "${c}" is missing`);
  }
  if (r.restricted !== 'BLOCK') p.push('restricted must be "BLOCK"');
  if (r.confidential && r.confidential.network !== 'azure-private-endpoint') {
    p.push('confidential routes must use network: "azure-private-endpoint"');
  }
  let share = 0;
  for (const [c, v] of Object.entries(r)) {
    if (v === 'BLOCK') continue;
    for (const d of v.deployments ?? []) {
      if (!d || /(^|[-:@/])latest$|\*/.test(d)) p.push(`${c}: deployment "${d}" is not pinned`);
    }
    share += Number(v.budgetShare ?? 0);
  }
  if (share > 1.0001) p.push(`budget shares sum to ${share} (> 1.0)`);
  if (qa.ai?.judgeDeployment && /(^|[-:@/])latest$/i.test(qa.ai.judgeDeployment)) {
    p.push(`ai.judgeDeployment "${qa.ai.judgeDeployment}" must be pinned`);
  }
  return p;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const p = checkGateway(
    JSON.parse(readFileSync('gateway/routes.json', 'utf8')),
    JSON.parse(readFileSync('.agents/qa.config.json', 'utf8'))
  );
  for (const x of p) console.log(`  - ${x}`);
  console.log(p.length ? `check-gateway: ${p.length} problem(s)` : 'check-gateway: Microsoft Azure OpenAI routes valid');
  process.exit(p.length ? 1 : 0);
}
