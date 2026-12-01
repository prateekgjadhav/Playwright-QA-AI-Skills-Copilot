---
name: authorized-security-testing
description: >-
  Executes non-destructive, rate-limited security checks (HTTP hardening headers, IDOR/authz/CSRF/JWT,
  benign-canary XSS/injection, and API security/SSRF-canary/upload validation) strictly on allowlisted
  non-production targets under a verified signed scope, producing redacted CVSS findings reports. Use
  whenever someone asks to verify a signed scope, test staging headers, IDOR, CSRF, XSS canaries, or
  run scoped API security checks and redacted CVSS findings reports. Not for functional RBAC matrices
  (auth-and-secret-management), functional API/contract tests (playwright-api-and-contract-testing),
  or CI sharding (ci-cd-and-sharding).
---

# Authorized Non-Production Security Testing

## Gate
**Disabled by default (`T4`).** This skill runs only when:
1. It is explicitly enabled in `.agents/qa.config.json` `skills.enabled` with an approval record under `governance/approvals/`, AND
2. `QA_SCOPE_FILE` points to an unexpired scope JSON under `governance/scopes/` whose targets are allowlisted non-production hosts in `environments[].hosts` (enforced by `hooks/verify-scope.mjs` and `playwright.config.ts`).

## Purpose
Verify that defensive security controls hold on non-production environments using synthetic accounts, benign canaries, and rate limits, and document findings with their authorization record.

## Scope
- **In scope:** `tests/sec/**/*.spec.ts`, passive security headers (`CSP`, `HSTS`, `X-Content-Type-Options`, cookie flags), cross-tenant IDOR/BOLA checks between synthetic users, CSRF/JWT validation, benign canary strings (`qa-canary-<id>'"<b>`), upload type/size rejection, and redacted CVSS reports in `reports/security/`.
- **Out of scope:** Production targets, destructive payloads, DoS, real user data, weaponized exploits, or unapproved external callback hosts.

## Responsibilities
- Verify scope first: `node hooks/verify-scope.mjs --check governance/scopes/<id>.json`.
- Use synthetic accounts from factories only; stop at the first confirmed injection/authz failure.
- Embed `scope_id`, `ticket`, and `authorized_by` in every report under `reports/security/<scope-id>.md` and run `scripts/secrets-scan.mjs` before sharing.

## Execution Instructions
1. Validate the scope file and export `QA_SCOPE_FILE=governance/scopes/<id>.json`.
2. Author or run Playwright security specs under `tests/sec/` (`npx playwright test --project=security`).
3. Write redacted, CVSS-scored findings to `reports/security/<scope-id>.md` and scan with `node scripts/secrets-scan.mjs reports/security`.

## Inputs and Outputs
- **Inputs:** `governance/scopes/<id>.json`, synthetic role credentials via `secretProvider`.
- **Outputs:** `tests/sec/*.spec.ts`, `reports/security/<scope-id>.md`.

## Dependencies
- `hooks/verify-scope.mjs`, `playwright.config.ts` (`security` project), `scripts/secrets-scan.mjs`.

## Example
```bash
node hooks/verify-scope.mjs --check governance/scopes/scope.example.json
QA_SCOPE_FILE=governance/scopes/scope.example.json npx playwright test --project=security
```
