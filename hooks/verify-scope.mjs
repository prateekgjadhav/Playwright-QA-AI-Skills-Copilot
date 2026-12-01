#!/usr/bin/env node
// preToolUse hook: gates T4 security test commands and validates Playwright/healer target URLs against environments[].hosts.
import { pathToFileURL } from 'node:url';
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve, sep } from 'node:path';
import { payload, block, guarded, projectDir } from './lib.mjs';
import { checkTarget } from '../rag/targets.mjs';

const SECURITY_RUN = /--project[=\s]+["']?security\b|\btests\/sec\//;
const TARGETED = /\bplaywright\b|heal\.mjs|\bBASE_URL=|\bQA_BASE_URL=/;

export function verifyScope(root, scopeRel, { now = Date.now() } = {}) {
  const errors = [];
  const scopesDir = resolve(root, 'governance', 'scopes');
  const file = resolve(root, scopeRel);
  if (!file.startsWith(scopesDir + sep)) return ['scope must live under governance/scopes/'];
  if (!existsSync(file)) return [`no scope at ${scopeRel}`];

  let scope;
  try {
    scope = JSON.parse(readFileSync(file, 'utf8'));
  } catch {
    return ['scope is not valid JSON'];
  }

  const start = Date.parse(scope.window?.start);
  const end = Date.parse(scope.window?.end);
  if (Number.isNaN(start) || Number.isNaN(end)) errors.push('scope has no valid window.start and window.end');
  else if (now < start) errors.push(`scope starts at ${scope.window.start}`);
  else if (now > end) errors.push(`scope expired at ${scope.window.end}`);

  if (!Array.isArray(scope.targets) || !scope.targets.length) errors.push('scope names no targets');
  if (!Array.isArray(scope.skills) || !scope.skills.length) errors.push('scope names no skills');
  if (!scope.ticket || !scope.authorized_by) errors.push('scope requires ticket and authorized_by');

  let qa = {};
  try {
    qa = JSON.parse(readFileSync(join(root, '.agents', 'qa.config.json'), 'utf8'));
  } catch {
    errors.push('cannot read .agents/qa.config.json');
  }

  const enabledSet = new Set((qa.skills?.enabled ?? []).filter((s) => s?.name && s?.approval).map((s) => s.name));
  const missingSkills = (scope.skills ?? []).filter((s) => !enabledSet.has(s));
  if (!enabledSet.size || missingSkills.length) {
    errors.push(`scope skill(s) not enabled with approval in qa.config.json: ${missingSkills.join(', ') || 'none'}`);
  }

  for (const h of scope.targets ?? []) {
    const r = checkTarget(h, qa);
    if (!r.ok) errors.push(`target ${h}: ${r.reason}`);
  }
  return errors;
}

export function checkCommand(root, cmd, env = process.env) {
  if (/--update-snapshots\b|\s-u(\s|$)/.test(cmd) && /\bplaywright\b/.test(cmd)) {
    return 'visual baselines are regenerated only by .github/workflows/update-baselines.yml in the pinned container';
  }
  if (SECURITY_RUN.test(cmd)) {
    const m = /\bQA_SCOPE_FILE=("[^"]+"|'[^']+'|\S+)/.exec(cmd);
    const scopeRel = m ? m[1].replace(/^['"]|['"]$/g, '') : env.QA_SCOPE_FILE;
    if (!scopeRel) {
      return 'security tests require QA_SCOPE_FILE=governance/scopes/<id>.json (security-scope-verify)';
    }
    const errors = verifyScope(root, scopeRel);
    if (errors.length) return `security scope refused: ${errors.join('; ')}`;
  }
  if (TARGETED.test(cmd)) {
    let qa = {};
    try {
      qa = JSON.parse(readFileSync(join(root, '.agents', 'qa.config.json'), 'utf8'));
    } catch {
      return 'cannot read .agents/qa.config.json (fail closed)';
    }
    for (const u of cmd.match(/https?:\/\/[^\s"'`)]+/g) ?? []) {
      const r = checkTarget(u, qa);
      if (!r.ok) return `target refused: ${r.reason}`;
    }
  }
  return null;
}

const argv = process.argv.slice(2);
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  if (argv[0] === '--check') {
    guarded(async () => {
      const errors = verifyScope(projectDir(), argv[1] ?? '');
      if (errors.length) {
        console.log(`scope INVALID:\n  - ${errors.join('\n  - ')}`);
        process.exit(1);
      }
      console.log(`scope valid: ${argv[1]}`);
    });
  } else {
    guarded(async () => {
      const p = await payload();
      const cmd = String(p.toolArgs?.command ?? '');
      if (!cmd) return;
      const r = checkCommand(projectDir(p), cmd);
      if (r) block(r);
    });
  }
}
