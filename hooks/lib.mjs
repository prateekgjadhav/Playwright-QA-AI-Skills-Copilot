// Shared helpers for GitHub Copilot / Agent hooks (.github/hooks/qa-governance.json).
// Fail-closed: any malformed input or internal error exits 2 and emits permissionDecision: "deny".
import { resolve } from 'node:path';

export function block(reason) {
  process.stdout.write(
    JSON.stringify({
      permissionDecision: 'deny',
      permissionDecisionReason: `[qa-pack] ${reason}`,
    }) + '\n'
  );
  process.stderr.write(`[qa-pack] ${reason}\n`);
  process.exit(2);
}

export function allow(additionalContext = null) {
  const out = { permissionDecision: 'allow' };
  if (additionalContext) out.additionalContext = additionalContext;
  process.stdout.write(JSON.stringify(out) + '\n');
  process.exit(0);
}

export async function payload() {
  let raw = '';
  for await (const chunk of process.stdin) raw += chunk;
  try {
    const parsed = JSON.parse(raw || '{}');
    // Normalize GitHub Copilot (toolName/toolArgs) and generic MCP hook schemas
    const toolName = parsed.toolName ?? parsed.tool_name ?? 'tool';
    const rawArgs = parsed.toolArgs ?? parsed.tool_input ?? {};
    const toolArgs = typeof rawArgs === 'string' ? JSON.parse(rawArgs || '{}') : rawArgs;
    return { ...parsed, toolName, toolArgs };
  } catch {
    return block('hook input is not valid JSON (fail closed)');
  }
}

export const projectDir = (p) => resolve(p?.cwd || process.env.GITHUB_WORKSPACE || process.cwd());

export function guarded(fn) {
  Promise.resolve()
    .then(fn)
    .then(
      (res) => {
        if (res && typeof res === 'object' && res.additionalContext) {
          allow(res.additionalContext);
        } else {
          allow();
        }
      },
      (e) => block(`hook error (fail closed): ${e?.message ?? e}`)
    );
}
