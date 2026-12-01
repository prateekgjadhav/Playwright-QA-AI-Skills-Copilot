---
name: auth-and-secret-management
description: >-
  Configures Playwright authentication setup projects (auth.setup.ts storageState per role),
  multi-role RBAC permission matrices (UI + API), and the pluggable secretProvider fixture backed by
  Azure Key Vault or CI OIDC environment variables with automatic redaction registration. Use whenever
  tests need auth.setup.ts sessions, multi-role RBAC permission matrices, or wiring Azure Key Vault
  into secretProvider to remove literal passwords. Not for authorized security/IDOR pentesting
  (authorized-security-testing), repo secret scanning (governance-and-compliance), or Azure OpenAI
  deployments/budgets (knowledge-and-azure-ai-ops).
---

# Authentication & Secret Management

## Purpose
Provide fast, reusable authenticated sessions per role, verify role-based authorization boundaries, and resolve credentials at runtime without literals or `.env` leaks.

## Scope
- **In scope:** `tests/auth.setup.ts`, `playwright.config.ts` `setup` + browser-role projects, multi-role allow/deny specs, and `src/fixtures/secret-providers.ts` (`azure-kv` via `@azure/identity` / `az` CLI, `ci-env`).
- **Out of scope:** Exploitative security probes (`authorized-security-testing`) or repository secret scanning (`governance-and-compliance`).

## Responsibilities
- Sign in once per role in `tests/auth.setup.ts` and write `.auth/<role>.json` (strictly git-ignored and stripped by `scrub-artifacts.mjs`).
- Resolve secrets solely via `await secretProvider.get(role)` which registers values with `registerForRedaction(value)` and fails closed if empty.
- Assert RBAC denial on both UI visibility and backend API status (`403`/`404`).

## Execution Instructions
1. Declare roles in `.agents/qa.config.json` `framework.roles` and reference names (e.g., `vaultName/secretName` or env key) in `secrets.refs`.
2. Update `tests/auth.setup.ts` and confirm `playwright.config.ts` maps `chromium/firefox/webkit` x `roles` with `dependencies: ['setup']`.
3. For RBAC specs, create isolated contexts per role (`browser.newContext({ storageState })`) and assert allow/deny matrix cells.
4. Run `npm run verify` and confirm `git check-ignore .auth/test.json` succeeds.

## Inputs and Outputs
- **Inputs:** `framework.roles`, `secrets.provider` (`azure-kv` | `ci-env`), `secrets.refs`.
- **Outputs:** `tests/auth.setup.ts`, `src/fixtures/secret-providers.ts`, role matrix specs.

## Dependencies
- `src/fixtures/redaction-registry.ts`, Azure CLI / OIDC `azure/login@v2` in CI.

## Example
```ts
const [email, password] = (await secretProvider.get('admin')).split(':');
await signIn.as(email, password);
await page.context().storageState({ path: '.auth/admin.json' });
```
