#!/usr/bin/env node
// postToolUse hook: validates edited TypeScript, governance JSON, skills, prompts, and qa.config.json.
import { pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';
import { relative } from 'node:path';
import { payload, block, guarded, projectDir } from './lib.mjs';

function run(cmd, args, cwd) {
  const r = spawnSync(cmd, args, { cwd, encoding: 'utf8', timeout: 120000, shell: process.platform === 'win32' });
  if (r.error) return { ok: false, out: `${cmd} unavailable (${r.error.code ?? r.error.message})` };
  return { ok: r.status === 0, out: `${r.stdout ?? ''}${r.stderr ?? ''}`.trim() };
}

export function checkFile(root, abs) {
  const rel = relative(root, abs).replace(/\\/g, '/');
  if (rel.startsWith('..')) return null;

  if (/^(src|tests)\/.+\.(m?[jt]sx?)$/.test(rel) || rel === 'playwright.config.ts') {
    const r = run('npx', ['--no-install', 'eslint', '--no-inline-config', '--max-warnings=0', rel], root);
    if (!r.ok) return `governance-lint failed for ${rel}:\n${r.out.slice(-2000)}`;
  }

  if (rel === '.agents/qa.config.json') {
    const v = run('node', ['scripts/validate-config.mjs'], root);
    if (!v.ok) return v.out;
  }

  if (/^\.github\/skills\//.test(rel) || rel === 'AGENTS.md' || /^prompts\//.test(rel) || /^\.github\/agents\//.test(rel)) {
    const r = run('node', ['scripts/skill-scan.mjs', rel], root);
    if (!r.ok) return `skill-scan failed for ${rel}:\n${r.out}`;
  }

  return null;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  guarded(async () => {
    const p = await payload();
    const root = projectDir(p);
    const args = p.toolArgs ?? {};
    const files = [args.file_path, args.path, ...(args.edits ?? []).map((e) => e?.file_path)].filter(Boolean);
    for (const f of new Set(files)) {
      const r = checkFile(root, f);
      if (r) block(r);
    }
  });
}
