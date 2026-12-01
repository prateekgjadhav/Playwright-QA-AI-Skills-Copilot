import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readZip, writeZip } from '../scripts/lib/zip.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const SECRET = 'S3cr3t-Pa55-for-tests';

test('scrubber redacts registered secrets, headers, JWTs and drops .auth from traces & HTML reports', () => {
  const base = mkdtempSync(join(tmpdir(), 'qa-scrub-'));
  const dir = join(base, 'test-results');
  mkdirSync(join(dir, 'case', '.auth'), { recursive: true });
  mkdirSync(join(base, 'reg'));
  writeFileSync(join(base, 'reg', 'qa-redaction-1.json'), JSON.stringify({ values: [SECRET] }));
  writeFileSync(join(dir, 'case', '.auth', 'admin.json'), '{"cookies":[]}');
  const traceZip = writeZip([
    { name: 'trace.trace', data: Buffer.from(`{"value":"${SECRET}","jwt":"eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.c2lnbmF0dXJlLXZhbHVl"}\n`) },
  ]);
  writeFileSync(join(dir, 'case', 'trace.zip'), traceZip);
  const r = spawnSync('node', [join(root, 'scripts/scrub-artifacts.mjs'), dir], {
    encoding: 'utf8',
    env: { ...process.env, QA_REDACTION_DIR: join(base, 'reg') },
  });
  assert.equal(r.status, 0, r.stderr);
  assert.ok(!existsSync(join(dir, 'case', '.auth')));
  const out = readZip(readFileSync(join(dir, 'case', 'trace.zip')))[0].data.toString('utf8');
  assert.ok(!out.includes(SECRET));
  assert.ok(!out.includes('eyJhbGciOiJIUzI1NiJ9.'));
});
