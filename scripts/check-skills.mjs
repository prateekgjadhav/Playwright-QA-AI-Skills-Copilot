#!/usr/bin/env node
// Validates .github/skills/*/SKILL.md against .agents/skills-catalog.json, AGENTS.md routing table,
// required sections, Not-for exclusions, and trigger-cases.json lexical accuracy.
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { join } from 'node:path';

const SKILLS_DIR = '.github/skills';
const CATALOG = JSON.parse(readFileSync('.agents/skills-catalog.json', 'utf8'));
const QA = existsSync('.agents/qa.config.json') ? JSON.parse(readFileSync('.agents/qa.config.json', 'utf8')) : {};
const T = { minTriggerAccuracy: 0.95, overlapThreshold: 0.5, ...(QA.skillEvaluation ?? {}) };

function parseFrontmatter(text) {
  const src = text.replace(/\r\n/g, '\n');
  if (!src.startsWith('---\n')) throw new Error('missing frontmatter');
  const end = src.indexOf('\n---', 3);
  if (end < 0) throw new Error('unclosed frontmatter');
  const lines = src.slice(4, end).split('\n');
  const data = {};
  for (let i = 0; i < lines.length; ) {
    const line = lines[i];
    if (!line.trim() || line.trim().startsWith('#')) {
      i++;
      continue;
    }
    const m = /^([A-Za-z][\w-]*):(?:[ \t]+(.*))?$/.exec(line);
    if (!m) throw new Error(`bad frontmatter line: ${line}`);
    const key = m[1];
    const value = (m[2] ?? '').trim();
    i++;
    if (/^[>|][+-]?$/.test(value)) {
      const block = [];
      while (i < lines.length && (/^\s+\S/.test(lines[i]) || !lines[i].trim())) block.push(lines[i++].trim());
      data[key] = block.filter(Boolean).join(' ');
    } else {
      data[key] = value.replace(/^(['"])(.*)\1$/, '$2');
    }
  }
  return { data, body: src.slice(end + 4).replace(/^\n/, '') };
}

const folders = existsSync(SKILLS_DIR)
  ? readdirSync(SKILLS_DIR).filter((f) => !f.startsWith('.') && statSync(join(SKILLS_DIR, f)).isDirectory()).sort()
  : [];

const hard = [];
const soft = [];
const skills = [];
const REQUIRED_SECTIONS = ['Non-negotiables', 'Inputs and outputs', 'Procedure', 'Verify', 'Evidence', 'Definition of Done'];

for (const f of folders) {
  const p = join(SKILLS_DIR, f, 'SKILL.md');
  if (!existsSync(p)) {
    hard.push(`schema: ${f}/SKILL.md missing`);
    continue;
  }
  const { data, body } = parseFrontmatter(readFileSync(p, 'utf8'));
  const desc = data.description ?? '';
  const useWhen = (/\bUse whenever\b\s*(.*?)(?=\s*\bNot for\b|$)/s.exec(desc)?.[1] ?? '').trim();
  const notFor = (/\bNot for\b\s*(.*)$/s.exec(desc)?.[1] ?? '').trim();
  const refs = [...notFor.matchAll(/\(([^)]*)\)/g)].flatMap((g) => g[1].match(/\b[a-z0-9]+(?:-[a-z0-9]+)+\b/g) ?? []);
  const sections = [...body.matchAll(/^## (.+)$/gm)].map((m) => m[1].trim());

  if (data.name !== f) hard.push(`schema: ${f} name "${data.name}" != folder`);
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(data.name ?? '')) hard.push(`schema: ${f} name not kebab-case`);
  if (Object.keys(data).some((k) => !['name', 'description'].includes(k))) hard.push(`schema: ${f} has disallowed frontmatter key (only name, description allowed)`);
  if (!desc || desc.length > 1024) hard.push(`schema: ${f} description empty or >1024 chars`);
  if (!useWhen || !notFor) hard.push(`schema: ${f} description needs "Use whenever" and "Not for"`);
  for (const sec of REQUIRED_SECTIONS) if (!sections.includes(sec)) hard.push(`sections: ${f} missing "## ${sec}"`);
  const cat = CATALOG.skills[f];
  if (!cat) hard.push(`catalogue: ${f} missing in .agents/skills-catalog.json`);
  if ((cat?.tier === 'T3' || cat?.tier === 'T4') && cat.default !== 'off') hard.push(`catalogue: ${cat.tier} skill ${f} must be default "off"`);
  if ((cat?.tier === 'T3' || cat?.tier === 'T4') && !sections.includes('Gate')) hard.push(`sections: ${cat.tier} skill ${f} missing "## Gate"`);

  skills.push({ name: f, description: desc, useWhen, notFor, notForSkills: refs });
}

const names = new Set(skills.map((s) => s.name));
for (const s of skills) {
  for (const ref of s.notForSkills) {
    if (!names.has(ref)) hard.push(`references: ${s.name} Not-for names unknown skill "${ref}"`);
  }
}
for (const n of Object.keys(CATALOG.skills)) {
  if (!names.has(n)) hard.push(`catalogue: lists "${n}" with no ${SKILLS_DIR}/${n}/SKILL.md`);
}

const agentsText = existsSync('AGENTS.md') ? readFileSync('AGENTS.md', 'utf8') : '';
const routingSec = agentsText.slice(agentsText.search(/^## Routing Table/m));
for (const n of names) if (!new RegExp(`(?<![\\w-])${n}(?![\\w-])`).test(routingSec)) hard.push(`routing: ${n} missing from AGENTS.md`);

const casesPath = 'tests/skills/trigger-cases.json';
if (existsSync(casesPath)) {
  const cases = JSON.parse(readFileSync(casesPath, 'utf8'));
  const STOP = new Set(('a an and any are as asks at be by can do does for from has have how i in into is it its me my of on or our '
    + 'over please should so some that the their them then there these this to up us use using user wants we what when whenever which '
    + 'who why will with you your new add make set get need needs help one two all each every more most only own same than via').split(' '));
  const stem = (w) => (w.length > 4 ? w.replace(/ies$/, 'y').replace(/(?:ing|ed|es|s)$/, '') : w);
  const tok = (s) => (String(s ?? '').toLowerCase().match(/[a-z0-9]+/g) ?? []).filter((w) => w.length > 1 && !STOP.has(w)).map(stem);
  const docs = skills.map((s) => ({
    name: s.name,
    nameT: new Set(tok(s.name.replace(/-/g, ' '))),
    useT: new Set(tok(s.useWhen)),
    whatT: new Set(tok(s.description.split(/\bUse (?:it )?whenever\b/)[0])),
    notT: new Set(tok(s.notFor)),
  }));
  const df = new Map();
  for (const d of docs) for (const t of new Set([...d.nameT, ...d.useT, ...d.whatT])) df.set(t, (df.get(t) ?? 0) + 1);
  const idf = (t) => Math.log(1 + docs.length / (df.get(t) ?? docs.length));

  let top1 = 0;
  for (const c of cases) {
    if (!names.has(c.expect)) {
      hard.push(`triggers: unknown expected skill ${c.expect}`);
      continue;
    }
    const q = new Set(tok(c.request));
    const ranked = docs
      .map((d) => {
        let score = 0;
        for (const t of q) {
          if (d.nameT.has(t)) score += 2 * idf(t);
          else if (d.useT.has(t)) score += idf(t);
          else if (d.whatT.has(t)) score += 0.5 * idf(t);
          else if (d.notT.has(t)) score -= 0.75 * idf(t);
        }
        return { name: d.name, score };
      })
      .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
    if (ranked[0].name === c.expect) top1++;
    else soft.push(`misroute: "${c.request}" -> ${ranked[0].name} (expected ${c.expect})`);
  }
  const acc = cases.length ? top1 / cases.length : 1;
  console.log(`check-skills: ${skills.length} skills, lexical trigger accuracy ${Math.round(acc * 100)}% (${top1}/${cases.length})`);
  if (acc < T.minTriggerAccuracy) hard.push(`triggers: accuracy ${Math.round(acc * 100)}% < ${Math.round(T.minTriggerAccuracy * 100)}%`);
}

for (const h of hard) console.log(`FAIL ${h}`);
for (const s of soft) console.log(`WARN ${s}`);
process.exit(hard.length ? 1 : 0);
