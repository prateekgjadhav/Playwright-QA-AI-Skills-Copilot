#!/usr/bin/env node
// Synchronizes and checks CI harden-runner egress lists against .agents/qa.config.json environments[].hosts.
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

export const INFRA = [
  'github.com:443',
  'api.github.com:443',
  'codeload.github.com:443',
  'objects.githubusercontent.com:443',
  'pipelines.actions.githubusercontent.com:443',
  'results-receiver.actions.githubusercontent.com:443',
  'productionresultssa0.blob.core.windows.net:443',
  'registry.npmjs.org:443',
  'token.actions.githubusercontent.com:443',
  'login.microsoftonline.com:443',
  'mcr.microsoft.com:443',
  'uploads.github.com:443',
];

const qa = JSON.parse(readFileSync('.agents/qa.config.json', 'utf8'));
const envHosts = [...new Set((qa.environments ?? []).flatMap((e) => e.hosts).map((h) => `${h}:443`))];
const allowed = new Set([...INFRA, ...envHosts]);

if (!process.argv.includes('--check')) {
  console.log(`e2e jobs: ${envHosts.join(' ')} + Microsoft/GitHub infra (${INFRA.length})`);
  process.exit(0);
}

const problems = [];
for (const f of readdirSync('.github/workflows').filter((x) => /\.ya?ml$/.test(x))) {
  const text = readFileSync(join('.github/workflows', f), 'utf8');
  for (const m of text.matchAll(/allowed-endpoints:\s*>?-?\s*\n?((?:\s+[^\n]+\n?)+?)(?=\n\s*-\s|\n\s*\w[\w-]*:|$)|allowed-endpoints:\s*"([^"]*)"/g)) {
    const list = (m[1] ?? m[2] ?? '').split(/\s+/).map((x) => x.replace(/^["'{]+|["'},]+$/g, '')).filter((x) => /:\d+$/.test(x));
    for (const e of list) if (!allowed.has(e) && !/^\$\{\{/.test(e)) problems.push(`${f}: ${e} is unlisted`);
  }
  if (/playwright test/.test(text) && envHosts.length) {
    for (const h of envHosts) if (!text.includes(h)) problems.push(`${f}: runs Playwright without allowing ${h}`);
  }
}
for (const p of problems) console.log(`  - ${p}`);
console.log(problems.length ? `egress-list: ${problems.length} problem(s)` : `egress-list: workflows match allowlist (${envHosts.length} host(s))`);
process.exit(problems.length ? 1 : 0);
