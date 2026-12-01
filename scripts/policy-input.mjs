#!/usr/bin/env node
// Builds OPA policy input JSON from .agents/qa.config.json, skills-catalog.json, waivers.json, quarantine.json, and governance/approvals/.
import { readFileSync, writeFileSync, existsSync, readdirSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

const argv = process.argv.slice(2);
const opt = (n) => (argv.includes(n) ? argv[argv.indexOf(n) + 1] : null);
const readJsonArr = (p, key) => (existsSync(p) ? JSON.parse(readFileSync(p, 'utf8'))[key] ?? [] : []);

const approvals = existsSync('governance/approvals')
  ? readdirSync('governance/approvals')
      .filter((f) => f.endsWith('.json'))
      .map((f) => ({ file: `governance/approvals/${f}`, ...JSON.parse(readFileSync(`governance/approvals/${f}`, 'utf8')) }))
  : [];

const input = {
  now: opt('--now') ?? new Date().toISOString(),
  config: JSON.parse(readFileSync('.agents/qa.config.json', 'utf8')),
  catalog: JSON.parse(readFileSync('.agents/skills-catalog.json', 'utf8')).skills,
  waivers: readJsonArr('governance/waivers.json', 'waivers'),
  quarantine: readJsonArr('governance/quarantine.json', 'quarantine'),
  approvals,
};

const json = JSON.stringify(input, null, 2);
if (opt('--out')) {
  mkdirSync(dirname(opt('--out')), { recursive: true });
  writeFileSync(opt('--out'), json + '\n');
} else {
  console.log(json);
}
