---
name: secret-provider-fixture
description: >-
  Wires the pluggable secretProvider worker fixture — Azure Key Vault (azure-kv via Entra ID / az
  CLI) or CI OIDC environment variables (ci-env) — so tests resolve credentials by reference at run
  time and every resolved value is registered for redaction. Use whenever tests need credentials, a new
  secret store must be supported, or a literal password, token or key is found in test code, or a test
  has a hard-coded password. Not for detecting leaked secrets (secrets-scan), test data
  (data-factory-authoring), or authenticated state (auth-setup-project), or checking whether a secret
  was committed (secrets-scan).
---

# Secret provider fixture

Tests know the name of a secret, never its value.

## Non-negotiables
- Never read `.env*`, log credential values, or expose them outside the worker-scoped `redaction-registry.ts`.
- A missing secret fails the test closed; there is no fallback default value.
- CI resolves Azure Key Vault secrets through OIDC federation (`azure/login@v2`), never stored long-lived client secrets.

## Inputs and outputs
- **In:** `secrets.provider` (`azure-kv` | `ci-env`); `secrets.refs`
- **Out:** adapter configuration and fixture usage

## Procedure
1. Select `azure-kv` (Azure Key Vault `<vault>/<secret>` via `az keyvault secret show`) or `ci-env` in `.agents/qa.config.json`.
2. Add references to `secrets.refs` (names only) through `config-proposal`.
3. Resolve in setup/fixtures with `await secretProvider.get('<ref>')` (which auto-registers via `registerForRedaction`).
4. Confirm `artifact-redaction` strips canary values from traces and reports.

## Verify
- `npx tsc --noEmit` exits 0
- canary value is absent from scrubbed artifacts

## Evidence
Add to the evidence block: secret references used (never values). Hashes, ids and counts only — never secrets, tokens, personal data or raw untrusted text.

## Definition of Done
- No credential literal remains and every value is redacted from artifacts.
