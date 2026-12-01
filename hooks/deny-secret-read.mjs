#!/usr/bin/env node
// preToolUse hook: blocks any file/search/shell tool invocation touching secret material or dumping environment variables.
import { pathToFileURL } from 'node:url';
import { payload, block, guarded } from './lib.mjs';

export const SECRET_PATH = new RegExp(
  [
    String.raw`(^|[\s/'"=:(])\.env(?!\.example\b)(\.[\w.-]+)?(?=$|[\s/'"):;|&*])`,
    String.raw`(^|[\s/'"=])\.auth(/|$|\s)`,
    String.raw`(^|[\s/'"=])secrets/`,
    String.raw`storage-?state[\w.-]*\.json`,
    String.raw`\bid_(rsa|dsa|ecdsa|ed25519)\b`,
    String.raw`\.(pem|p12|pfx|key|keystore|jks)(?=$|[\s'"):;|&])`,
    String.raw`(^|[\s/'"=])\.(npmrc|netrc|pypirc|git-credentials)\b`,
    String.raw`(~|\$HOME|/home/[^/\s]+|/Users/[^/\s]+)/\.(ssh|aws|azure|kube|docker|gnupg)(/|$|\s)`,
    String.raw`\.config/gcloud\b`,
    String.raw`\.agents/rag-index\b`,
  ].join('|'),
  'i'
);

export const ENV_DUMP =
  /(^|[;&|]\s*)(printenv\b|env\s*($|[;&|>])|set\s*($|[;&|>])|export\s+-p\b|declare\s+-x\b)|\/proc\/[^\s]*\/environ|\bGet-ChildItem\s+env:/i;

export function check(p) {
  const i = p.toolArgs ?? p.tool_input ?? {};
  const toolName = p.toolName ?? p.tool_name ?? 'tool';
  const fields = [
    i.file_path,
    i.path,
    i.pattern,
    i.glob,
    i.command,
    i.notebook_path,
    ...(i.edits ?? []).map((e) => e?.file_path),
  ].filter((x) => typeof x === 'string');

  for (const f of fields) {
    if (SECRET_PATH.test(f)) {
      return `${toolName} touches secret material (${f.slice(0, 80)}). Use @fixtures secretProvider by reference.`;
    }
  }
  if (typeof i.command === 'string' && ENV_DUMP.test(i.command)) {
    return 'dumping process environment variables is forbidden';
  }
  return null;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  guarded(async () => {
    const r = check(await payload());
    if (r) block(r);
  });
}
