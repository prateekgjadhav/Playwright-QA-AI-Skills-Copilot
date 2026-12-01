#!/usr/bin/env node
// Scans source and artifacts for secrets/PII without printing matched values.
import { readFileSync, existsSync, statSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { pathToFileURL } from 'node:url';
import { redact } from '../rag/security.mjs';

const SKIP = [/^node_modules\//, /^\.git\//, /^tests-pack\//, /^LICENSE$/, /\.(png|jpe?g|gif|webp|zip|woff2?|ico|pdf)$/i];
const EXTRA = [
  ['TOKEN', /\b(Bearer|Basic)\s+[A-Za-z0-9._~+/=-]{16,}/],
  ['JWT', /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/],
  ['PRIVATE_KEY', /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
];

export function scanFile(rel, text) {
  const out = [];
  for (const [i, line] of text.split('\n').entries()) {
    if (line.includes('qa-scan: not-a-secret')) continue;
    const r = redact(line, { allowDomains: ['example.com', 'example.org', 'example.net', 'example.test', 'test', 'users.noreply.github.com'] });
    for (const [rule, n] of Object.entries(r.counts ?? {})) if (n) out.push({ file: rel, line: i + 1, rule });
    for (const [rule, re] of EXTRA) if (re.test(line)) out.push({ file: rel, line: i + 1, rule });
  }
  return out;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const root = process.cwd();
  const args = process.argv.slice(2);
  const files = [];
  const walk = (p) => {
    if (!existsSync(p)) return;
    const rel = relative(root, p).replace(/\\/g, '/');
    if (rel && SKIP.some((r) => r.test(rel))) return;
    if (statSync(p).isDirectory()) {
      for (const n of readdirSync(p)) walk(join(p, n));
    } else {
      files.push(rel || p);
    }
  };
  if (args.length) args.forEach((a) => walk(join(root, a)));
  else walk(root);

  const findings = files.flatMap((f) => {
    const buf = readFileSync(join(root, f));
    if (buf.subarray(0, 8000).includes(0)) return [];
    return scanFile(f, buf.toString('utf8'));
  });
  for (const f of findings) console.log(`${f.rule} ${f.file}:${f.line}`);
  console.log(`secrets-scan: ${files.length} file(s), ${findings.length} finding(s)`);
  process.exit(findings.length ? 1 : 0);
}
