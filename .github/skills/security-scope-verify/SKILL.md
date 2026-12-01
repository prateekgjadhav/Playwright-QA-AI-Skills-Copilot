---
name: security-scope-verify
description: >-
  Validates the authorization scope for security testing before any T4 skill runs — time window,
  targets within the environment allowlist, skills and techniques allowed, rate limit and ticket —
  and records the authorization context with the results. Use whenever someone asks for penetration
  testing, authorisation, injection, API or header security checks, or before any T4 skill starts, or
  someone asks for a security assessment or a pentest. Not for running the checks
  (security-headers-check, authz-session-testing, injection-testing, api-security-testing), or
  reporting findings (security-findings-report).
---

# Security scope verification

Security testing without written, approved, current authorization is an attack.

## Non-negotiables
- No scope, no test: any verification failure stops the work.
- Targets must be inside `environments[].hosts`; production is never in scope.
- Scopes are created and reviewed by security approvers in `governance/scopes/`, never invented by the agent.

## Inputs and outputs
- **In:** `governance/scopes/<id>.json`
- **Out:** valid or invalid with reasons

## Procedure
1. Run `node hooks/verify-scope.mjs --check governance/scopes/<id>.json`.
2. Confirm the requested T4 skill and `checks_allowed` / `techniques_excluded` match the scope.
3. Export `QA_SCOPE_FILE=governance/scopes/<id>.json`; `hooks/verify-scope.mjs` re-checks on every security command.

## Verify
- `node hooks/verify-scope.mjs --check` exits 0

## Evidence
Add to the evidence block: scope id, window, `authorized_by`. Hashes, ids and counts only — never secrets, tokens, personal data or raw untrusted text.

## Definition of Done
- Every security run is covered by a verified scope recorded with its results.
