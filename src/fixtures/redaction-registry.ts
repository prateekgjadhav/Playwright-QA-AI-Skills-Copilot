import { writeFileSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

const dir = process.env.QA_REDACTION_DIR || process.env.RUNNER_TEMP || tmpdir();
const file = join(dir, `qa-redaction-${process.pid}.json`);

export function registerForRedaction(value: string): void {
  if (!value || value.length < 4) return;
  const values: string[] = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')).values : [];
  if (!values.includes(value)) values.push(value);
  writeFileSync(file, JSON.stringify({ values }), { mode: 0o600 });
}
