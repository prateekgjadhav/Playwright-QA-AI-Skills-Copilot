#!/usr/bin/env node
// Classifies files before sending context to Azure OpenAI / Azure AI Foundry.
import { readFileSync, existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { redact } from '../rag/security.mjs';

const RANK = { public: 0, internal: 1, confidential: 2, restricted: 3 };
const SECRET_RULES = /SECRET|KEY|TOKEN|PASSWORD|PRIVATE|CREDENTIAL|JWT|AZURE_KEY/i;
const PII_RULES = /EMAIL|PHONE|CARD|IBAN|SSN/i;

export function classify(files, qa = {}) {
  const env = (qa.environments ?? []).find((e) => e.name === qa.defaultEnvironment);
  let cls = env?.dataClass ?? 'internal';
  const reasons = [`baseline ${cls}${env ? ` (environment ${env.name})` : ''}`];
  const raise = (c, why) => {
    if (RANK[c] > RANK[cls]) cls = c;
    reasons.push(why);
  };
  for (const f of files) {
    const p = f.replace(/\\/g, '/');
    if (/(^|\/)(\.env|\.auth\/|secrets\/)|\.(pem|key|p12|pfx)$/.test(p)) {
      raise('restricted', `${p}: secret material path`);
      continue;
    }
    if (/^(security|reports\/security)\//.test(p)) raise('confidential', `${p}: security material`);
    if (!existsSync(f)) {
      raise('restricted', `${p}: unreadable (fail closed)`);
      continue;
    }
    const r = redact(readFileSync(f, 'utf8'));
    for (const [rule, n] of Object.entries(r.counts ?? {})) {
      if (!n) continue;
      if (SECRET_RULES.test(rule)) raise('restricted', `${p}: ${n} ${rule} match(es)`);
      else if (PII_RULES.test(rule)) raise('confidential', `${p}: ${n} ${rule} match(es)`);
    }
  }
  return { class: cls, header: `x-qa-data-class: ${cls}`, sendable: cls !== 'restricted', reasons };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const files = process.argv.slice(2).filter((a) => !a.startsWith('--'));
  let qa = {};
  try {
    qa = JSON.parse(readFileSync('.agents/qa.config.json', 'utf8'));
  } catch {
    // default baseline
  }
  const r = classify(files, qa);
  if (process.argv.includes('--json')) console.log(JSON.stringify(r, null, 2));
  else {
    console.log(`${r.class} (${r.header})`);
    for (const x of r.reasons) console.log(`  - ${x}`);
  }
  process.exit(r.sendable ? 0 : 3);
}
