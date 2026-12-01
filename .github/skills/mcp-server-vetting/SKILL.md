---
name: mcp-server-vetting
description: >-
  Vets MCP servers configured in .vscode/mcp.json before allowing them: authorization checks for
  remote servers, minimal scopes, and SHA-256 pins of every tool name, description and schema in
  mcp.lock.json so a changed description blocks execution. Use whenever a new MCP server is proposed,
  a server's tools change, or the pin check fails. Not for skill files (skill-scan), retrieved
  content (prompt-injection-defense), or runner egress (egress-policy).
---

# MCP server vetting

A tool description is an instruction to the model: pin it like code.

## Non-negotiables
- Only MCP servers explicitly reviewed in `.vscode/mcp.json` and pinned in `mcp.lock.json` may be used.
- Any unpinned change to a tool description or schema blocks CI until re-vetted by AppSec CODEOWNERS.
- Remote MCP servers require Entra ID / OAuth 2.1 audience-bound tokens (no token passthrough).

## Inputs and outputs
- **In:** `.vscode/mcp.json` server definition
- **Out:** `mcp.lock.json` tool pin entries

## Procedure
1. Audit remote auth metadata and least-privilege scopes if applicable.
2. Run `node scripts/mcp-pin.mjs --write --server <name>` (for supported local stdio servers like `qa-knowledge`) and inspect descriptions for prompt injection.
3. Require AppSec CODEOWNERS review on PRs touching `.vscode/mcp.json` or `mcp.lock.json`.
4. Verify in CI with `node scripts/mcp-pin.mjs --check`.

## Verify
- `node scripts/mcp-pin.mjs --check` exits 0

## Evidence
Add to the evidence block: server name, pinned tool count, check exit code. Hashes, ids and counts only — never secrets, tokens, personal data or raw untrusted text.

## Definition of Done
- The server is in `.vscode/mcp.json`, pinned in `mcp.lock.json`, and verified clean.
