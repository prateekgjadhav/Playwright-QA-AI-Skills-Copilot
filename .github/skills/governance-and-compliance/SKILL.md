---
name: governance-and-compliance
description: >-
  Enforces AST ESLint governance, OPA policy rules, time-boxed waivers, environment allowlist and
  runner egress synchronization, dependency pin audits, secret scanning, and trace artifact
  scrubbing. Use whenever code or governance configs change, a branch needs merge readiness
  verification, an environment host or waiver changes, or traces/artifacts must be scrubbed or
  audited for dependency pins. Not for Azure OpenAI budgets, MCP pinning, or RAG evaluations
  (knowledge-and-azure-ai-ops), or network mocking (playwright-fixtures-and-data).
---

# Governance, Allowlists, Secrets & Supply-Chain Compliance

## Purpose
Keep every test change, target environment, waiver, artifact, and dependency pinned, non-production, and free of leaked secrets.

## Scope
- **In scope:** `npm run verify`, `eslint/qa-rules.mjs`, `policy/qa.rego`, `governance/waivers.json`, `environments[]` allowlist & `scripts/egress-list.mjs`, `scripts/check-pins.mjs`, `scripts/secrets-scan.mjs`, and `scripts/scrub-artifacts.mjs`.
- **Out of scope:** Model gateway routing, RAG knowledge promotion, and AI eval gates (`knowledge-and-azure-ai-ops`).

## Responsibilities
- Reject `eslint-disable` comments (`noInlineConfig: true`); exceptions require a single-rule, exact-path waiver (`<= 90` days, `approver !== owner`, approval record in `governance/approvals/`).
- Keep `.agents/qa.config.json` `environments[].hosts` strictly non-production with `reviewBy <= 90` days and synchronized with CI `harden-runner` egress (`scripts/egress-list.mjs --check`).
- Omit matched credential strings in `secrets-scan.mjs`; scrub all trace/report/HAR archives via `scripts/scrub-artifacts.mjs` before upload.

## Execution Instructions
1. Run `npm run verify` and `opa eval` via `node scripts/policy-input.mjs` to validate code, config, waivers, and quarantine.
2. When adding/renewing an environment, update `.agents/qa.config.json`, run `node scripts/validate-config.mjs`, and sync workflow egress with `node scripts/egress-list.mjs --check`.
3. Before artifact sharing or commit, run `node scripts/scrub-artifacts.mjs <dirs>` and `node scripts/secrets-scan.mjs`.
4. Audit immutable pins via `node scripts/check-pins.mjs` and `npm audit signatures`.

## Inputs and Outputs
- **Inputs:** Changed files, `.agents/qa.config.json`, `governance/*.json`, artifact directories.
- **Outputs:** Verification exit codes, clean scrubbed artifacts, PR-reviewed config/waiver diffs.

## Dependencies
- `eslint/qa-rules.mjs`, `policy/qa.rego`, `scripts/validate-config.mjs`, `scripts/egress-list.mjs`, `scripts/scrub-artifacts.mjs`, `scripts/secrets-scan.mjs`, `scripts/check-pins.mjs`.

## Example
```bash
npm run verify
node scripts/egress-list.mjs --check
node scripts/scrub-artifacts.mjs blob-report test-results playwright-report
```
