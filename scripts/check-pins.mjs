#!/usr/bin/env node
// Validates supply-chain pinning: GitHub Actions by 40-hex commit SHA, container images by @sha256 digest,
// Playwright container version aligned with @playwright/test, and exact npm versions.
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

export function checkPins(root = process.cwd()) {
  const f = [];
  const pkgPath = join(root, 'package.json');
  const pkg = existsSync(pkgPath) ? JSON.parse(readFileSync(pkgPath, 'utf8')) : {};
  const pwLib = pkg.devDependencies?.['@playwright/test'] ?? pkg.dependencies?.['@playwright/test'];

  const wfDir = join(root, '.github/workflows');
  for (const w of existsSync(wfDir) ? readdirSync(wfDir).filter((x) => /\.ya?ml$/.test(x)) : []) {
    const text = readFileSync(join(wfDir, w), 'utf8');
    for (const [i, line] of text.split('\n').entries()) {
      const u = /^\s*-?\s*uses:\s*([^\s#]+)/.exec(line);
      if (u && !u[1].startsWith('./') && !/@[0-9a-f]{40}$/.test(u[1])) {
        f.push(`${w}:${i + 1} action not pinned to commit SHA: ${u[1]}`);
      }
      const img = /\bimage:\s*["']?([^\s"'#]+)/.exec(line);
      if (img && !/@sha256:[0-9a-f]{64}$/.test(img[1])) {
        f.push(`${w}:${i + 1} image not pinned by @sha256 digest: ${img[1]}`);
      }
    }
    const pw = /mcr\.microsoft\.com\/playwright:v(\d+\.\d+\.\d+)/.exec(text);
    if (pw && pwLib && pw[1] !== pwLib) {
      f.push(`${w}: runner image Playwright ${pw[1]} differs from @playwright/test ${pwLib}`);
    }
  }

  for (const block of ['dependencies', 'devDependencies', 'optionalDependencies']) {
    for (const [n, v] of Object.entries(pkg[block] ?? {})) {
      if (!/^\d+\.\d+\.\d+(-[\w.]+)?$/.test(v)) f.push(`package.json ${block}.${n} is not an exact version: ${v}`);
    }
  }
  if (!existsSync(join(root, 'package-lock.json'))) {
    f.push('package-lock.json is missing: run npm install once and commit it');
  }
  return f;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const argv = process.argv.slice(2);
  const f = checkPins(argv.includes('--root') ? argv[argv.indexOf('--root') + 1] : process.cwd());
  for (const x of f) console.log(`  - ${x}`);
  console.log(f.length ? `check-pins: ${f.length} unpinned reference(s)` : 'check-pins: every reference is pinned');
  process.exit(f.length ? 1 : 0);
}
